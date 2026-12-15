"use client"
import Dialog from "@/components/Dialog"
import useDialog from "@/hooks/useDialog"
import { useBprDetailsSelection } from "@/store/bprDetailsSlice"
import { useRouter } from "next/navigation"
import { createActivityLog } from "@/utils/auxiliary/createActivityLog"
import { overrideBprStatus } from "@/lib/bpr/overrideBprStatus"
import { MaterialSwitchBlocked } from "@/lib/materialSwitch/result"
import BlockedNotice from "@/components/MaterialSwitch/BlockedNotice"
import { useState } from "react"


const StatusDialog = () => {

  const { bpr, options } = useBprDetailsSelection();
  const router = useRouter();
  const { resetDialogContext } = useDialog()
  const [blocked, setBlocked] = useState<{ statusId: string, result: MaterialSwitchBlocked } | null>(null)
  const statuses = new Map(options.bprStatuses.map(s => [s.id, s.name]))

  const handleClick = async (statusId: string, switchOverrideReason?: string) => {

    if (!bpr) return;
    const result = await overrideBprStatus(bpr.id, statusId, undefined, switchOverrideReason)
    if (result.status === 'blocked') {
      setBlocked({ statusId, result })
      return
    }
    setBlocked(null)
    const selectedStatus = statuses.get(statusId)
    resetDialogContext()
    await createActivityLog('Modify Statuts', 'bpr', bpr.id, { context: `Status changed to ${selectedStatus}` })
    router.refresh()
  }

  return (
    <Dialog.Root identifier="changeBprStatus">
      <Dialog.Title>{blocked ? 'Batch Blocked' : 'Change Status To...'}</Dialog.Title>

      {blocked && (
        <BlockedNotice
          result={blocked.result}
          onBack={() => setBlocked(null)}
          onOverride={(reason) => handleClick(blocked.statusId, reason)}
        />
      )}

      <div className={`${blocked ? 'hidden' : 'grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`}>
        {options.bprStatuses.map((status) => {
          return (
            <button key={status.id} style={{ backgroundColor: status.bgColor, color: status.textColor }} className='btn btn-neutral' onClick={() => handleClick(status.id)}>{status.name}</button>
          )
        })}
      </div>

    </Dialog.Root>
  )
}

export default StatusDialog
