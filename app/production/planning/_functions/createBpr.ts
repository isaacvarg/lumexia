"use server"

import { BatchSize } from "@/types/batchSize"
import { createActivityLog } from "@/utils/auxiliary/createActivityLog"
import { createBprBom } from "@/lib/bpr/createBprBom"
import { generateBprBatchStepEntries } from "./generateBprBatchStepEntries"
import lotActions from "@/actions/inventory/lotActions"
import { Item } from "@/types/item"
import { generateLotNumber } from "@/utils/lot/generateLotNumber"
import lotOriginActions from "@/actions/inventory/lotOriginActions"
import { accountingActions } from "@/actions/accounting"
import { getUser } from "@/actions/users/getUser"
import { uom } from "@/configs/staticRecords/unitsOfMeasurement"
import { bprStatuses } from "@/configs/staticRecords/bprStatuses"
import prisma from "@/lib/prisma"
import { findBlocksForNewBatch, lockMaterialSwitches, recordOverrides } from "@/lib/materialSwitch/check"
import { markSwitchDue } from "@/lib/materialSwitch/due"
import { MaterialSwitchBlocked, toBlockedResult } from "@/lib/materialSwitch/result"

interface BprWizardData {
  size: BatchSize,
  mbprId: string,
  selectedItem: Item,
}

type CreateBprResult = { status: 'created' } | MaterialSwitchBlocked

// overrideReason lets an admin create the batch despite a planned material switch.
export const createBpr = async (wizardData: BprWizardData, overrideReason?: string): Promise<CreateBprResult> => {

  const user = await getUser()
  const reason = overrideReason?.trim()
  const isOverriding = !!reason && user.roles.isSystemAdmin

  // The check, the BPR and its materials go together, so the next request sees this batch's claim on stock.
  const { bpr, blocks } = await prisma.$transaction(async (tx) => {
    await lockMaterialSwitches(tx)

    const size = await tx.batchSize.findUniqueOrThrow({ where: { id: wizardData.size.id } })
    if (size.mbprId !== wizardData.mbprId) throw new Error("The batch size doesn't belong to this MBPR.")

    const blocks = await findBlocksForNewBatch(tx, wizardData.mbprId, size.quantity)
    if (blocks.length > 0 && !isOverriding) return { bpr: null, blocks }

    const bpr = await tx.batchProductionRecord.create({
      data: {
        mbprId: wizardData.mbprId,
        bprStatusId: bprStatuses.draft,
        batchSizeId: size.id,
      },
    })
    await createBprBom(tx, bpr.id, wizardData.mbprId, size.quantity)
    if (blocks.length > 0 && reason) await recordOverrides(tx, blocks, { bprId: bpr.id, userId: user.id, reason })

    return { bpr, blocks }
  }, { maxWait: 10000, timeout: 20000 })

  if (!bpr) return toBlockedResult(blocks, user.roles.isSystemAdmin)

  const lotPayload = {
    itemId: wizardData.selectedItem.id,
    lotNumber: generateLotNumber(wizardData.selectedItem.referenceCode),
    initialQuantity: 0, //wizardData.size.quantity,
    uomId: uom.pounds,
  }

  const lot = await lotActions.createNew(lotPayload)


  // todo this must be specified and stored else where because different products have different densities and therefore differing container weights. also some products are filled into different containers than drums.

  await lotOriginActions.createNew({
    lotId: lot.id,
    originType: 'batchProduction',
    bprId: bpr.id,
  });


  await generateBprBatchStepEntries(bpr.id)

  await accountingActions.pricing.createQueue({
    itemId: wizardData.selectedItem.id,
    isCompleted: false,
  })

  await createActivityLog('Create BPR', 'bpr', bpr.id, { context: `BPR #${bpr.referenceCode} created` })
  await createActivityLog('Create Lot', 'lot', lot.id, { context: `Lot was created from bpr #${bpr.referenceCode}` })

  for (const block of blocks) {
    await createActivityLog('Override Material Switch', 'bpr', bpr.id, {
      context: `Created with ${block.fromItemName} despite the planned switch to ${block.toItemName}. Reason: ${reason}`,
    })
    await markSwitchDue(block.switchId, block)
  }

  return { status: 'created' }
}
