"use server"

import prisma from "@/lib/prisma"
import { getUser } from "@/actions/users/getUser"
import { switchStatuses } from "@/lib/materialSwitch/evaluate"
import { createActivityLog } from "@/utils/auxiliary/createActivityLog"

// Cancelling lifts the block, so only the owner or an admin can do it.
export const cancelSwitch = async (switchId: string, reason: string) => {
  const user = await getUser()
  const materialSwitch = await prisma.plannedMaterialSwitch.findUniqueOrThrow({ where: { id: switchId } })

  if (!user.roles.isSystemAdmin && materialSwitch.ownerId !== user.id) {
    throw new Error("Forbidden: only the owner or a system admin may cancel a switch")
  }
  if (!reason.trim()) throw new Error("A reason is required")

  const { count } = await prisma.plannedMaterialSwitch.updateMany({
    where: { id: switchId, status: switchStatuses.open },
    data: { status: switchStatuses.cancelled, closedAt: new Date() },
  })
  if (count === 0) return

  await createActivityLog('Cancel Material Switch', 'plannedMaterialSwitch', switchId, { context: `Cancelled. Reason: ${reason.trim()}` })
}
