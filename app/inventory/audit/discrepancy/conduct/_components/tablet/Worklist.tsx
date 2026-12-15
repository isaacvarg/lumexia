'use client'

import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { findScanPayload } from "@/lib/scan/scanPayload"
import { useState } from "react"
import { TbCheck, TbChevronRight } from "react-icons/tb"
import { AuditWorklistItem } from "../../_actions/getAuditWorklist"

const { audited } = discrepancyAuditItemStatuses

interface WorklistProps {
  worklist: AuditWorklistItem[]
  onSelect: (row: AuditWorklistItem) => void
  onScan: (scanned: string) => void
}

const Worklist = ({ worklist, onSelect, onScan }: WorklistProps) => {

  const [isShowingAudited, setIsShowingAudited] = useState(false)
  const [search, setSearch] = useState('')

  const auditedCount = worklist.filter((row) => row.statusId === audited).length
  const query = search.trim().toLowerCase()

  // a search covers the whole audit, whichever tab is open
  const rows = worklist.filter((row) => query
    ? `${row.item.name} ${row.item.referenceCode}`.toLowerCase().includes(query)
    : (row.statusId === audited) === isShowingAudited)

  // The scanner types into whatever has focus, so a scan can land in the search box.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    const scanned = findScanPayload(search)
    event.currentTarget.blur()
    if (!scanned) return
    setSearch('')
    onScan(scanned)
  }

  const tabs = [
    { label: `To do (${worklist.length - auditedCount})`, value: false },
    { label: `Audited (${auditedCount})`, value: true },
  ]

  return (
    <section className="flex min-h-0 min-w-0 flex-col gap-y-4" aria-label="Items in this audit">

      <input
        type="search"
        aria-label="Find an item by name or code"
        placeholder="No label? Find the item by name or code"
        className="input h-14 w-full shrink-0 text-lg"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={handleKeyDown}
      />

      {!query && (
        <div className="grid shrink-0 grid-cols-2 gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              aria-pressed={isShowingAudited === tab.value}
              className={`btn h-12 text-lg ${isShowingAudited === tab.value ? 'btn-neutral' : 'btn-ghost'}`}
              onClick={() => setIsShowingAudited(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {rows.length === 0 && (
        <p className="p-4 text-lg">
          {query ? 'No items in this audit match that search.' : isShowingAudited ? 'Nothing audited yet.' : 'Every item is audited. You can close the audit.'}
        </p>
      )}

      <ul className="flex flex-col gap-y-2 landscape:md:overflow-y-auto">
        {rows.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              className="flex min-h-16 w-full cursor-pointer items-center gap-x-4 rounded-xl bg-base-100 px-5 py-3 text-left hover:bg-base-300 active:bg-base-300"
              onClick={() => onSelect(row)}
            >
              <span className="min-w-0 grow">
                <span className="block text-lg font-medium wrap-anywhere">{row.item.name}</span>
                <span className="block text-base text-base-content/80">{row.item.referenceCode}</span>
              </span>
              {row.statusId === audited ? <TbCheck className="shrink-0 text-2xl" aria-label="Audited" /> : <TbChevronRight className="shrink-0 text-2xl" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Worklist
