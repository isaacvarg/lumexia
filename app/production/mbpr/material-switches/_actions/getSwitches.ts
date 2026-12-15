"use server"

import prisma from "@/lib/prisma"
import { getUser } from "@/actions/users/getUser"
import { getAvailablePounds } from "@/lib/materialSwitch/check"
import { closeDoneSwitches, findDueForProduct } from "@/lib/materialSwitch/due"
import { switchStatuses } from "@/lib/materialSwitch/evaluate"

export const getSwitches = async () => {
  const user = await getUser()

  // A version can also be activated from the MBPR wizard, so catch up before listing.
  const products = await prisma.plannedMaterialSwitch.findMany({
    where: { status: switchStatuses.open },
    distinct: ['producesItemId'],
    select: { producesItemId: true },
  })
  const dueIds = new Set<string>()
  for (const { producesItemId } of products) {
    await closeDoneSwitches(producesItemId)
    const due = await findDueForProduct(producesItemId)
    due.forEach((_, switchId) => dueIds.add(switchId))
  }

  const switches = await prisma.plannedMaterialSwitch.findMany({
    include: { producesItem: true, fromItem: true, toItem: true, owner: true },
    orderBy: [{ createdAt: 'desc' }],
  })

  return Promise.all(switches.map(async (s) => {
    const isOpen = s.status === switchStatuses.open
    return {
      id: s.id,
      status: s.status,
      isDue: dueIds.has(s.id),
      productName: s.producesItem.name,
      fromItemName: s.fromItem.name,
      toItemName: s.toItem.name,
      concentration: s.concentration,
      ownerName: s.owner.name ?? 'Unknown',
      notes: s.notes,
      switchBy: s.switchBy,
      available: isOpen ? await getAvailablePounds(prisma, s.fromItemId, { countDrafts: true }) : null,
      canCancel: isOpen && (user.roles.isSystemAdmin || s.ownerId === user.id),
    }
  }))
}

export type SwitchRow = Awaited<ReturnType<typeof getSwitches>>[number]
