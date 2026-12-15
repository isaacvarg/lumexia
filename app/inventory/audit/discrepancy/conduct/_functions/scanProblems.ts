import { SelectItemResult } from "@/store/discrepancySlice"

export const scanProblems: Record<Exclude<SelectItemResult, 'opened'>, { title: string, description: string }> = {
  unknownLabel: {
    title: 'Label not recognized',
    description: 'No lot was found for that label. Scan it again, or pick the item from the list.',
  },
  notInAudit: {
    title: 'Not in this audit',
    description: "That lot's item isn't part of this audit, so nothing was opened.",
  },
  failed: {
    title: 'Could not open the item',
    description: 'Check the connection and scan again.',
  },
}
