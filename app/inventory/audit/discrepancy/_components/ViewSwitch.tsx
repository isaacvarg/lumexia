'use client'

import useToast from "@/hooks/useToast"
import { useTransition } from "react"
import { DiscrepancyAuditView, setDiscrepancyAuditView } from "../_actions/discrepancyAuditView"

const ViewSwitch = ({ current }: { current: DiscrepancyAuditView }) => {

  const { toast } = useToast()
  const [isPending, startTransition] = useTransition()
  const next = current === 'tablet' ? 'classic' : 'tablet'

  const handleSwitch = () => startTransition(async () => {
    try {
      await setDiscrepancyAuditView(next)
    } catch {
      toast('View not changed', 'Check the connection and try again.', 'error')
    }
  })

  return (
    <button
      type="button"
      className="btn btn-ghost min-h-12 border-base-content/20"
      disabled={isPending}
      onClick={handleSwitch}
    >
      {isPending ? 'Switching…' : next === 'classic' ? 'Use classic view' : 'Use tablet view'}
    </button>
  )
}

export default ViewSwitch
