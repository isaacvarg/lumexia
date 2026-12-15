'use server'

import { getUserConfig } from "@/actions/users/getUserConfig"
import { updateUserConfig } from "@/actions/users/updateUserConfig"
import { revalidatePath } from "next/cache"

export type DiscrepancyAuditView = 'tablet' | 'classic'

const configName = 'discrepancyAuditView'

// The classic view is the original interface, kept as a fallback. The choice is saved per user.
export const getDiscrepancyAuditView = async (): Promise<DiscrepancyAuditView> => {
  const config = await getUserConfig(configName)
  return config?.value === 'classic' ? 'classic' : 'tablet'
}

export const setDiscrepancyAuditView = async (view: DiscrepancyAuditView) => {
  await updateUserConfig(configName, view)
  revalidatePath('/inventory/audit/discrepancy', 'layout')
}
