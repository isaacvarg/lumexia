"use server"

import { Prisma } from "@prisma/client"
import prisma from "@/lib/prisma"
import { getUser } from "@/actions/users/getUser"
import { recordStatuses } from "@/configs/staticRecords/recordStatuses"
import { getPoundFactors } from "@/lib/materialSwitch/check"
import { userKinds } from "@/lib/userKinds"
import { createActivityLog } from "@/utils/auxiliary/createActivityLog"

export type CreateSwitchesInput = {
  fromItemId: string
  toItemId: string
  // ISO time; null means only when stock runs out
  switchBy: string | null
  ownerId: string
  notes: string
  // one switch each: every product has its own MBPR to change
  products: { producesItemId: string, concentration: number }[]
}

// Saves every product or none. Returns a message when the input can't be saved.
export const createSwitches = async (input: CreateSwitchesInput): Promise<{ error: string | null }> => {
  const user = await getUser()
  const productIds = input.products.map((p) => p.producesItemId)
  const switchBy = input.switchBy ? new Date(input.switchBy) : null

  if (productIds.length === 0) return { error: "Choose at least one product." }
  if (input.fromItemId === input.toItemId) return { error: "The new material has to differ from the old one." }
  if (switchBy && isNaN(switchBy.getTime())) return { error: "The switch-by date isn't valid." }
  if (input.products.some((p) => !(p.concentration > 0 && p.concentration <= 100))) {
    return { error: "Every concentration must be above 0 and at most 100%." }
  }

  const [mbprs, fromItem, toItem, owner, factors] = await Promise.all([
    prisma.masterBatchProductionRecord.findMany({
      where: {
        producesItemId: { in: productIds },
        recordStatusId: recordStatuses.active,
        BillOfMaterial: { some: { itemId: input.fromItemId, recordStatusId: { not: recordStatuses.archived } } },
      },
      select: { producesItemId: true, producesItem: { select: { name: true } } },
    }),
    prisma.item.findUnique({ where: { id: input.fromItemId } }),
    prisma.item.findUnique({ where: { id: input.toItemId } }),
    prisma.user.findFirst({ where: { id: input.ownerId, kind: userKinds.human, disabled: false } }),
    getPoundFactors(prisma),
  ])
  const productNames = new Map(mbprs.map((m) => [m.producesItemId, m.producesItem.name]))

  if (!fromItem || productIds.some((id) => !productNames.has(id))) {
    return { error: "A chosen product no longer uses that material. Reload the page and try again." }
  }
  if (!toItem || toItem.recordStatusId === recordStatuses.archived) return { error: "Choose a new material that isn't archived." }
  if (!owner) return { error: "Choose an active user as the owner." }
  if (!factors.has(fromItem.inventoryUomId)) {
    return { error: `${fromItem.name} is stocked in a unit with no standard conversion to pounds, so its stock can't be checked.` }
  }

  let created
  try {
    created = await prisma.$transaction(input.products.map((p) =>
      prisma.plannedMaterialSwitch.create({
        data: {
          producesItemId: p.producesItemId,
          concentration: p.concentration,
          fromItemId: input.fromItemId,
          toItemId: input.toItemId,
          switchBy,
          ownerId: input.ownerId,
          notes: input.notes.trim() || null,
          createdById: user.id,
        },
      })
    ))
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { error: "A chosen product already has an open switch for this material. Reload the page and try again." }
    }
    throw error
  }

  for (const s of created) {
    await createActivityLog('Plan Material Switch', 'plannedMaterialSwitch', s.id, {
      context: `${productNames.get(s.producesItemId)}: ${fromItem.name} will be replaced by ${toItem.name} at ${s.concentration}%`,
    })
  }
  return { error: null }
}
