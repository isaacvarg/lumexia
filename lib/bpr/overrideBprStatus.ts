"use server"

import { getUser } from "@/actions/users/getUser"
import prisma from "@/lib/prisma"
import { findBlocksForBpr, MaterialSwitchBlockedError, recordOverrides } from "@/lib/materialSwitch/check"
import { MaterialSwitchBlocked, toBlockedResult } from "@/lib/materialSwitch/result"
import { createActivityLog } from "@/utils/auxiliary/createActivityLog"
import { setBprStatusManually } from "./transitions"

// Returns blocked when a planned material switch has to happen first. An admin can go ahead by giving
// switchOverrideReason.
export const overrideBprStatus = async (
  bprId: string,
  toStatusId: string,
  reason?: string,
  switchOverrideReason?: string,
): Promise<{ status: 'changed' } | MaterialSwitchBlocked> => {
  const user = await getUser()
  const switchReason = switchOverrideReason?.trim()

  try {
    if (switchReason && user.roles.isSystemAdmin) {
      const blocks = await findBlocksForBpr(prisma, bprId)
      await recordOverrides(prisma, blocks, { bprId, userId: user.id, reason: switchReason })
      for (const block of blocks) {
        await createActivityLog('Override Material Switch', 'bpr', bprId, {
          context: `Kept ${block.fromItemName} despite the planned switch to ${block.toItemName}. Reason: ${switchReason}`,
        })
      }
    }
    await setBprStatusManually(bprId, toStatusId, user.id, reason ?? switchReason)
    return { status: 'changed' }
  } catch (error) {
    if (error instanceof MaterialSwitchBlockedError) return toBlockedResult(error.blocks, user.roles.isSystemAdmin)
    throw error
  }
}
