"use server"

import prisma from "@/lib/prisma"
import { getUserId } from "@/actions/users/getUserId"
import { recordStatuses } from "@/configs/staticRecords/recordStatuses"
import { switchStatuses } from "@/lib/materialSwitch/evaluate"
import { userKinds } from "@/lib/userKinds"

export type MaterialProduct = { id: string, name: string, concentration: number, isPlanned: boolean }

// Every material used by an active MBPR, with the products that use it.
export const getFormOptions = async () => {
  const [userId, mbprs, items, users, openSwitches] = await Promise.all([
    getUserId(),
    prisma.masterBatchProductionRecord.findMany({
      where: { recordStatusId: recordStatuses.active },
      select: {
        producesItem: { select: { id: true, name: true } },
        BillOfMaterial: {
          where: { recordStatusId: { not: recordStatuses.archived } },
          select: { concentration: true, itemId: true },
        },
      },
    }),
    prisma.item.findMany({
      where: { recordStatusId: { not: recordStatuses.archived } },
      select: { id: true, name: true, referenceCode: true },
      orderBy: { name: 'asc' },
    }),
    prisma.user.findMany({
      where: { kind: userKinds.human, disabled: false },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.plannedMaterialSwitch.findMany({
      where: { status: switchStatuses.open },
      select: { producesItemId: true, fromItemId: true },
    }),
  ])

  const planned = new Set(openSwitches.map((s) => `${s.producesItemId}:${s.fromItemId}`))
  const productsByMaterial = new Map<string, Map<string, MaterialProduct>>()
  for (const { producesItem, BillOfMaterial } of mbprs) {
    // a material can be used in several steps of one version
    const totals = new Map<string, number>()
    for (const line of BillOfMaterial) totals.set(line.itemId, (totals.get(line.itemId) ?? 0) + line.concentration)

    totals.forEach((total, itemId) => {
      const products = productsByMaterial.get(itemId) ?? new Map<string, MaterialProduct>()
      products.set(producesItem.id, {
        ...producesItem,
        // rounded to drop float noise from summed lines
        concentration: Number(total.toFixed(6)),
        isPlanned: planned.has(`${producesItem.id}:${itemId}`),
      })
      productsByMaterial.set(itemId, products)
    })
  }

  const labelled = items.map((i) => ({ id: i.id, label: `${i.name} (${i.referenceCode})` }))

  return {
    currentUserId: userId,
    materials: labelled.flatMap((item) => {
      const products = productsByMaterial.get(item.id)
      if (!products) return []
      return [{ ...item, products: Array.from(products.values()).sort((a, b) => a.name.localeCompare(b.name)) }]
    }),
    items: labelled,
    users: users.map((u) => ({ id: u.id, name: u.name ?? 'Unnamed user' })),
  }
}

export type SwitchFormOptions = Awaited<ReturnType<typeof getFormOptions>>
