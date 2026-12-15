"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Dialog from "@/components/Dialog"
import useDialog from "@/hooks/useDialog"
import { cancelSwitch } from "../_actions/cancelSwitch"
import { SwitchRow } from "../_actions/getSwitches"

const StatusBadge = ({ row }: { row: SwitchRow }) => {
  if (row.status === 'completed') return <span className="badge badge-success">Completed</span>
  if (row.status === 'cancelled') return <span className="badge badge-ghost">Cancelled</span>
  if (row.isDue) return <span className="badge badge-warning">Switch now</span>
  return <span className="badge badge-info">Waiting</span>
}

const SwitchesTable = ({ switches }: { switches: SwitchRow[] }) => {
  const { showDialog } = useDialog()
  const [selected, setSelected] = useState<SwitchRow | null>(null)

  if (switches.length === 0) {
    return <p className="text-base-content/60 py-8 text-center">No material switches planned yet.</p>
  }

  return (
    <div className="overflow-x-auto">
      <Dialog.Root identifier="cancelMaterialSwitch">
        <Dialog.Title>Cancel Material Switch</Dialog.Title>
        {selected && <CancelForm key={selected.id} row={selected} />}
      </Dialog.Root>

      <table className="table">
        <thead>
          <tr>
            <th>Product</th>
            <th>Old material</th>
            <th>Free to use</th>
            <th>Switch by</th>
            <th>New material</th>
            <th>Owner</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {switches.map((row) => (
            <tr key={row.id}>
              <td className="font-medium">
                {row.productName}
                {row.notes && <p className="text-sm font-normal text-base-content/60 max-w-xs">{row.notes}</p>}
              </td>
              <td>{row.fromItemName}</td>
              <td className="tabular-nums whitespace-nowrap">
                {row.available === null ? '–' : `${Math.round(row.available * 100) / 100} lb`}
              </td>
              <td className="whitespace-nowrap" suppressHydrationWarning>
                {row.switchBy ? new Date(row.switchBy).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'When it runs out'}
              </td>
              <td>{row.toItemName} at {row.concentration}%</td>
              <td>{row.ownerName}</td>
              <td className="whitespace-nowrap"><StatusBadge row={row} /></td>
              <td>
                {row.canCancel && (
                  <button
                    className="btn btn-sm btn-ghost"
                    onClick={() => { setSelected(row); showDialog('cancelMaterialSwitch') }}
                  >
                    Cancel
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const CancelForm = ({ row }: { row: SwitchRow }) => {
  const router = useRouter()
  const { resetDialogContext } = useDialog()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleCancel = async () => {
    setIsSaving(true)
    setError(null)
    try {
      await cancelSwitch(row.id, reason)
      resetDialogContext()
      router.refresh()
    } catch {
      setError('The switch could not be cancelled. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 mt-4">
      <p>Batches of {row.productName} will no longer be blocked because of {row.fromItemName}.</p>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Reason</span>
        <textarea className="textarea w-full" value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-error">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" className="btn" onClick={resetDialogContext}>Keep switch</button>
        <button type="button" className="btn btn-error" disabled={isSaving || !reason.trim()} onClick={handleCancel}>Cancel switch</button>
      </div>
    </div>
  )
}

export default SwitchesTable
