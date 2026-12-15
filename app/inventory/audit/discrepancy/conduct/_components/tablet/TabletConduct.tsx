'use client'

import ScanListener from "@/components/Scan/ScanListener"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import useToast from "@/hooks/useToast"
import { findScanPayload, parseScanPayload } from "@/lib/scan/scanPayload"
import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { TbArrowLeft } from "react-icons/tb"
import Sheet from "../../../_components/tablet/Sheet"
import ViewSwitch from "../../../_components/ViewSwitch"
import { completeDiscrepancyAudit } from "../../_actions/completeDiscrepancyAudit"
import { scanProblems } from "../../_functions/scanProblems"
import CountItem from "./CountItem"
import ScanHome from "./ScanHome"

// Two screens: scan (with the worklist) and count. Completing an item always leads back to scan.
// Covers the app shell, whose sidebar and page padding leave too little room on a tablet.
const TabletConduct = () => {

  const router = useRouter()
  const { toast } = useToast()
  const { audit, item, itemLots, isItemLoading, isCompleting, worklist } = useDiscrepancySelection()
  const { setSelectedItem, setScannedLot, completeItem, clearItem } = useDiscrepancyActions()

  const [lastCompleted, setLastCompleted] = useState<string | null>(null)
  // a lot of another item, scanned before the open item was completed
  const [nextScan, setNextScan] = useState<string | null>(null)
  const [isClosingAudit, setIsClosingAudit] = useState(false)
  const [isSubmittingClose, setIsSubmittingClose] = useState(false)

  // the refresh drops the cached audit list, which would show the progress from before this visit
  const leaveFor = (path: string) => {
    router.push(path)
    router.refresh()
  }

  const openItem = async (id: string, fromLot: boolean) => {
    const result = await setSelectedItem(id, fromLot)
    if (result !== 'opened') toast(scanProblems[result].title, scanProblems[result].description, 'error')
  }

  const handleScan = (raw: string) => {
    if (isItemLoading || isCompleting) return
    // a scan can't act on the screen behind an open sheet or the command palette
    if (document.querySelector('[role="dialog"][data-state="open"]')) return

    // digits typed on the count pad can still be in the scan buffer
    const scanned = findScanPayload(raw) ?? raw
    const lotId = parseScanPayload(scanned).id
    if (itemLots.some((lot) => lot.id === lotId)) {
      setScannedLot(lotId)
      return
    }

    if (item && item.statusId !== discrepancyAuditItemStatuses.audited) {
      setNextScan(scanned)
      return
    }

    openItem(scanned, true)
  }

  const handleComplete = async () => {
    if (!item) return false
    const name = item.item.name
    const isCompleted = await completeItem()

    if (isCompleted) setLastCompleted(name)
    else toast('Not completed', `${name} could not be marked as audited. Please try again.`, 'error')

    return isCompleted
  }

  const handleNextScan = async (shouldComplete: boolean) => {
    const scanned = nextScan
    if (!scanned) return
    if (shouldComplete && !(await handleComplete())) return
    setNextScan(null)
    openItem(scanned, true)
  }

  const handleCloseAudit = async () => {
    if (!audit) return
    setIsSubmittingClose(true)
    try {
      await completeDiscrepancyAudit(audit.id)
      leaveFor('/inventory/audit')
    } catch (error) {
      console.error('Failed', error)
      setIsSubmittingClose(false)
      toast('Audit not closed', 'Check the connection and try again.', 'error')
    }
  }

  const remaining = worklist?.filter((row) => row.statusId === discrepancyAuditItemStatuses.notChecked).length ?? 0
  const auditName = audit ? (audit.itemType?.name ?? 'All items') : ''

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-base-200 text-base-content">

      <header className="flex shrink-0 items-center gap-x-3 border-b border-base-300 bg-base-100 px-3 py-2">
        {item ? (
          <button type="button" className="btn btn-ghost h-12 text-lg" disabled={isCompleting} onClick={clearItem}>
            <TbArrowLeft className="text-2xl" /> Back to scan
          </button>
        ) : (
          <button type="button" className="btn btn-ghost h-12 text-lg" onClick={() => leaveFor('/inventory/audit/discrepancy')}>
            <TbArrowLeft className="text-2xl" /> All audits
          </button>
        )}
        <p className="min-w-0 grow truncate text-center text-lg font-medium">{auditName}</p>
        <ViewSwitch current="tablet" />
      </header>

      {item ? (
        <CountItem key={item.id} item={item} onComplete={handleComplete} />
      ) : (
        <ScanHome
          lastCompleted={lastCompleted}
          onSelect={(row) => openItem(row.itemId, false)}
          onScan={handleScan}
          onCloseAudit={() => setIsClosingAudit(true)}
        />
      )}

      <ScanListener onScanComplete={handleScan}><></></ScanListener>

      {isItemLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-base-200/80" role="status">
          <p className="flex items-center gap-x-3 rounded-2xl bg-base-100 p-8 text-xl"><span className="loading loading-spinner" /> Opening item…</p>
        </div>
      )}

      {nextScan && item && (
        <Sheet
          title={`Finished with ${item.item.name}?`}
          description="You scanned a lot of a different item, and this one isn't marked as audited yet."
          onClose={() => setNextScan(null)}
        >
          <div className="flex flex-col gap-y-3">
            <button type="button" className="btn btn-success h-16 text-lg" disabled={isCompleting} onClick={() => handleNextScan(true)}>Complete it and open the next</button>
            <button type="button" className="btn h-14 text-lg" disabled={isCompleting} onClick={() => handleNextScan(false)}>Open the next without completing</button>
            <button type="button" className="btn btn-ghost h-14 text-lg" disabled={isCompleting} onClick={() => setNextScan(null)}>Stay on this item</button>
          </div>
        </Sheet>
      )}

      {isClosingAudit && (
        <Sheet
          title="Close this audit?"
          description={remaining > 0
            ? `${remaining} ${remaining === 1 ? "item hasn't" : "items haven't"} been audited and will be marked incomplete. A closed audit can't be reopened.`
            : "Every item is audited. A closed audit can't be reopened."}
          onClose={() => { if (!isSubmittingClose) setIsClosingAudit(false) }}
        >
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn h-16 text-lg" disabled={isSubmittingClose} onClick={() => setIsClosingAudit(false)}>Keep auditing</button>
            <button type="button" className={`btn h-16 text-lg ${remaining > 0 ? 'btn-error' : 'btn-primary'}`} disabled={isSubmittingClose} onClick={handleCloseAudit}>
              {isSubmittingClose ? 'Closing…' : 'Close audit'}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

export default TabletConduct
