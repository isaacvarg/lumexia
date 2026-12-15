'use server'

import prisma from "@/lib/prisma"
import { DiscrepancyItem } from "./getDiscrepancyItem"
import { getUserId } from "@/actions/users/getUserId"
import { transactionTypes } from "@/configs/staticRecords/transactionTypes"
import { uom } from "@/configs/staticRecords/unitsOfMeasurement"

export const handleZeroDepletions = async (lots: Pick<DiscrepancyItem['lots'][number], 'id' | 'totalQuantityOnHand'>[], itemId: string) => {

  const userId = await getUserId()
  const { adjustmentAddition } = transactionTypes

  const responses = await Promise.all(lots.map(async (lot) => {
    const currentQuantity = Math.abs(lot.totalQuantityOnHand);

    const transaction = await prisma.transaction.create({
      data: {
        transactionTypeId: adjustmentAddition,
        amount: currentQuantity,
        userId,
        systemNote: `Discrepancy Audit Item Adjustment via Zero Depletion Bulk Action`,
        userNote: '',
        uomId: uom.pounds,
        lotId: lot.id,
      }
    });


    const auditItemTransaction = await prisma.discrepancyAuditItemTransaction.create({
      data: {
        auditItemId: itemId,
        transactionId: transaction.id,
        quantityBefore: lot.totalQuantityOnHand,
        quantityAfter: 0,
      }
    });

  }))

  return responses;

}
