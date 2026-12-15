'use client'

import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"
import { useEffect, useState } from "react"
import { BsQrCodeScan } from "react-icons/bs"
import { TbCheck } from "react-icons/tb"
import ProgressBar from "../../../_components/tablet/ProgressBar"
import { AuditWorklistItem } from "../../_actions/getAuditWorklist"
import Worklist from "./Worklist"

interface ScanHomeProps {
  lastCompleted: string | null
  onSelect: (row: AuditWorklistItem) => void
  onScan: (scanned: string) => void
  onCloseAudit: () => void
}

const ScanHome = ({ lastCompleted, onSelect, onScan, onCloseAudit }: ScanHomeProps) => {

  const { auditId, worklist } = useDiscrepancySelection()
  const { getWorklist } = useDiscrepancyActions()
  const [hasFailed, setHasFailed] = useState(false)

  const loadWorklist = async () => {
    setHasFailed(false)
    const isLoaded = await getWorklist()
    if (!isLoaded) setHasFailed(true)
  }

  // Runs on every return here, so items completed on another tablet show up too.
  useEffect(() => {
    if (!auditId) return
    getWorklist().then((isLoaded) => setHasFailed(!isLoaded))
  }, [auditId, getWorklist])

  const auditedCount = worklist?.filter((row) => row.statusId === discrepancyAuditItemStatuses.audited).length ?? 0

  return (
    <div className="min-h-0 grow overflow-y-auto landscape:md:overflow-hidden">
      <div className="mx-auto grid max-w-6xl gap-6 p-5 landscape:md:h-full landscape:md:grid-cols-[2fr_3fr]">

        <div className="flex flex-col gap-y-5">
          {lastCompleted && (
            <p role="status" className="flex items-center gap-x-3 rounded-xl bg-success/20 p-4 text-lg font-medium">
              <TbCheck className="shrink-0 text-2xl" /> <span className="min-w-0 wrap-anywhere">{lastCompleted} is audited</span>
            </p>
          )}

          <div className="flex grow flex-col items-center justify-center gap-y-5 rounded-2xl bg-base-100 p-8 text-center">
            <BsQrCodeScan className="text-8xl text-primary" />
            <div>
              <h1 className="font-poppins text-3xl font-semibold">{lastCompleted ? 'Scan the next lot' : 'Scan a lot to start'}</h1>
              <p className="mt-1 text-lg text-base-content/80">Its item opens here with every lot to count.</p>
            </div>
          </div>

          {worklist && <ProgressBar done={auditedCount} total={worklist.length} />}

          <button type="button" className="btn btn-outline h-14 text-lg" disabled={!worklist} onClick={onCloseAudit}>
            Close audit
          </button>
        </div>

        {worklist ? (
          <Worklist worklist={worklist} onSelect={onSelect} onScan={onScan} />
        ) : hasFailed ? (
          <div className="flex flex-col items-start gap-y-3 p-4">
            <p className="text-lg">The item list didn&apos;t load. You can still scan.</p>
            <button type="button" className="btn h-12" onClick={loadWorklist}>Try again</button>
          </div>
        ) : (
          <p className="flex items-center gap-x-3 p-4 text-lg" role="status"><span className="loading loading-spinner" /> Loading items…</p>
        )}
      </div>
    </div>
  )
}

export default ScanHome
