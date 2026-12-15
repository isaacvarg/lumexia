'use client'

import { dateFormatString } from "@/configs/data/dateFormatString"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import useToast from "@/hooks/useToast"
import { ItemType } from "@prisma/client"
import { DateTime } from "luxon"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { TbChevronRight, TbPlus } from "react-icons/tb"
import { beginDiscrepancyAuditCascade } from "../../_actions/beginDiscrepancyAuditCascade"
import { ActiveDiscrepancyAudit } from "../../_actions/getActiveDiscrepancyAudits"
import ProgressBar from "./ProgressBar"
import Sheet from "./Sheet"

const TabletLanding = ({ actives, itemTypes }: { actives: ActiveDiscrepancyAudit[], itemTypes: ItemType[] }) => {

  const router = useRouter()
  const { toast } = useToast()
  const [isStartOpen, setIsStartOpen] = useState(false)
  const [isStarting, setIsStarting] = useState(false)

  const handleStart = async (itemTypeId: string | null) => {
    setIsStarting(true)
    try {
      const audit = await beginDiscrepancyAuditCascade(itemTypeId)
      router.push(`/inventory/audit/discrepancy/conduct?id=${audit.id}`)
    } catch (error) {
      console.error('Failed', error)
      toast('Audit not started', 'Check the connection and try again.', 'error')
      setIsStarting(false)
    }
  }

  const newestFirst = [...actives].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

  return (
    <div className="flex flex-col gap-y-4">

      {newestFirst.length === 0 && (
        <p className="rounded-2xl bg-base-100 p-8 text-lg">No audits in progress. Start one to build a list of items to count.</p>
      )}

      {newestFirst.map((active) => {
        const audited = active.items.filter((item) => item.statusId === discrepancyAuditItemStatuses.audited).length

        return (
          <Link
            key={active.id}
            href={`/inventory/audit/discrepancy/conduct?id=${active.id}`}
            className="flex items-center gap-x-4 rounded-2xl bg-base-100 p-6 hover:bg-base-300 active:bg-base-300"
          >
            <div className="flex min-w-0 grow flex-col gap-y-3">
              <div>
                <h2 className="font-poppins text-2xl font-semibold">{active.itemType ? active.itemType.name : 'All items'}</h2>
                <p className="text-base text-base-content/80">Started {DateTime.fromJSDate(active.createdAt).toFormat(dateFormatString)}</p>
              </div>
              <ProgressBar done={audited} total={active.items.length} />
            </div>
            <TbChevronRight className="shrink-0 text-3xl" />
          </Link>
        )
      })}

      <button type="button" className="btn btn-primary h-16 text-lg" onClick={() => setIsStartOpen(true)}>
        <TbPlus className="text-2xl" /> Start a new audit
      </button>

      {isStartOpen && (
        <Sheet
          title="Start a new audit"
          description="Choose what to count. Every purchased item of that type goes on the list."
          size="wide"
          onClose={() => { if (!isStarting) setIsStartOpen(false) }}
        >
          {isStarting ? (
            <p className="flex items-center justify-center gap-x-3 py-12 text-lg" role="status">
              <span className="loading loading-spinner" /> Building the item list…
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button type="button" className="btn btn-primary btn-soft h-auto min-h-16 text-lg" onClick={() => handleStart(null)}>All items</button>
              {itemTypes.map((itemType) => (
                <button key={itemType.id} type="button" className="btn h-auto min-h-16 text-lg" onClick={() => handleStart(itemType.id)}>
                  {itemType.name}
                </button>
              ))}
            </div>
          )}
        </Sheet>
      )}
    </div>
  )
}

export default TabletLanding
