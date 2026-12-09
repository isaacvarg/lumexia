'use client'
import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { TbAlertTriangle, TbArrowRight, TbFlag, TbArrowsDiff, TbGitCompare, TbRefresh, TbZoomQuestion } from "react-icons/tb"
import type { ExtractionReviewQueue } from "@/lib/documentExtractions/queries"
import type { Finding } from "@/lib/documentExtractions/crossChecks"
import { clearDocumentExtractionFailure } from "@/actions/documentExtractions"
import { MethodBadge } from "@/components/DocumentExtractions/presentation"
import { slugify } from "@/utils/slug"

type Row = ExtractionReviewQueue["toCheck"][number]
type View = "toCheck" | "conflicts" | "failed" | "crossChecks"

const views: { view: View; label: string; icon: typeof TbZoomQuestion; empty: string }[] = [
  { view: "toCheck", label: "Facts to check", icon: TbZoomQuestion, empty: "Nothing waits for a check." },
  { view: "conflicts", label: "Changed on re-read", icon: TbArrowsDiff, empty: "No re-read changed a verified fact." },
  { view: "failed", label: "Unreadable", icon: TbAlertTriangle, empty: "The agent could read every document." },
  { view: "crossChecks", label: "Cross-checks", icon: TbGitCompare, empty: "The sheets agree with each other and with the items' INCI aliases." },
]

const checkLabel: Record<Finding["check"], string> = {
  same_cas_different_names: "Same CAS, different names",
  regulatory_disagreement: "Regulatory listings disagree",
  implied_classification: "Component hazard not in classification",
  inci_mismatch: "INCI doesn't match aliases",
}

const itemHref = (item: { id: string; name: string }) => `/inventory/items/${slugify(item.name)}?id=${item.id}&tab=files`

// One cross-check finding with the facts behind it, each with the items whose documents state it.
const FindingRow = ({ finding }: { finding: Finding }) => (
  <li className="flex flex-col gap-2 px-4 py-3">
    <div className="flex flex-wrap items-center gap-2">
      <span className={`badge badge-soft badge-sm ${finding.severity === "warning" ? "badge-warning" : "badge-info"}`}>{checkLabel[finding.check]}</span>
      <span className="font-medium">{finding.summary}</span>
    </div>
    <ul className="flex flex-col gap-1 border-l-2 border-base-300 pl-3 text-xs">
      {finding.facts.map((f) => (
        <li key={f.factId} className="flex flex-wrap gap-x-2">
          <span>{f.items.map((i, n) => <span key={i.id}>{n > 0 && ", "}<Link href={itemHref(i)} className="link">{i.name}</Link></span>)}</span>
          <span className="text-base-content/70">{f.printed}</span>
          <span className="text-base-content/50">{f.page && `${f.page} `}<q className="italic">{f.quote}</q></span>
        </li>
      ))}
    </ul>
  </li>
)

const documentHref = (doc: Row["documents"][number]) => `/inventory/items/${slugify(doc.item.name)}?id=${doc.item.id}&tab=files&document=${doc.id}`
const reviewHref = (row: Row) => `/quality/documents/extractions/${row.id}`

const age = (at: Date | string) => {
  const days = Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000)
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`
}

const unique = (values: (string | null)[]) => Array.from(new Set(values.filter((v): v is string => !!v)))

// One document's file as a card: whose it is, what kind, and how much of it waits for a check.
const DocumentCard = ({ row, view, onChanged }: { row: Row; view: View; onChanged: () => void }) => {
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const first = row.documents[0]
  const items = unique(row.documents.map((d) => d.item.name))
  const done = row.total - row.toCheck
  const reviewable = view !== "failed"

  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="badge badge-neutral badge-sm shrink-0">{first.type}</span>
        <div className="flex flex-wrap justify-end gap-1">{row.methods.map((m) => <MethodBadge key={m} method={m} />)}</div>
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-2 font-semibold leading-snug">{items.join(", ")}</h3>
        <p className="truncate text-sm text-base-content/60" title={first.name}>{first.name}</p>
        {first.supplier && <p className="truncate text-xs text-base-content/50">{first.supplier}</p>}
      </div>
      {view === "toCheck" && (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-warning">{row.toCheck} to check</span>
            <span className="text-base-content/50">{done} of {row.total} done</span>
          </div>
          <progress className="progress progress-success h-1.5 w-full" value={done} max={row.total || 1} />
          {(row.flagged > 0 || row.lowConfidence > 0) && (
            <div className="flex flex-wrap gap-1">
              {row.flagged > 0 && <span className="badge badge-warning badge-sm gap-1" title="The agent asked a person to check these"><TbFlag className="size-3" />{row.flagged} flagged</span>}
              {row.lowConfidence > 0 && <span className="badge badge-warning badge-soft badge-sm gap-1" title="The agent read these with medium or low confidence"><TbAlertTriangle className="size-3" />{row.lowConfidence} less certain</span>}
            </div>
          )}
          <p className="line-clamp-2 text-xs text-base-content/60">{row.partsToCheck.join(" · ")}</p>
        </div>
      )}
      {view === "conflicts" && <p className="text-sm text-warning">{row.conflicts} verified fact{row.conflicts === 1 ? "" : "s"} changed on re-read</p>}
      {view === "failed" && row.failureReason && <p className="line-clamp-3 text-sm text-error">{row.failureReason}</p>}
      <p className="mt-auto text-xs text-base-content/40">Read {age(row.createdAt)}</p>
    </>
  )

  return (
    <li className="flex flex-col rounded-xl border border-base-300 bg-base-100 transition hover:border-primary/60 hover:shadow-md">
      {reviewable ? (
        <Link href={reviewHref(row)} className="flex flex-1 flex-col gap-3 p-4">{body}</Link>
      ) : (
        <div className="flex flex-1 flex-col gap-3 p-4">{body}</div>
      )}
      <div className="flex items-center justify-end gap-1 border-t border-base-300 px-2 py-1.5">
        {error && <span role="alert" className="mr-auto truncate text-xs text-error">{error}</span>}
        <Link href={documentHref(first)} className="btn btn-ghost btn-xs">Open item</Link>
        {view === "failed" ? (
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            disabled={retrying}
            title="The agent will try reading it again"
            onClick={async () => {
              setRetrying(true)
              const result = await clearDocumentExtractionFailure(row.id)
              setRetrying(false)
              if (result.ok) onChanged()
              else setError(result.error)
            }}
          >
            <TbRefresh /> Retry
          </button>
        ) : (
          <Link href={reviewHref(row)} className="btn btn-primary btn-xs">Review <TbArrowRight /></Link>
        )}
      </div>
    </li>
  )
}

type Sort = "oldest" | "newest" | "fewest" | "attention"

const ReviewQueue = ({ queue, crossChecks }: { queue: ExtractionReviewQueue; crossChecks: Finding[] }) => {
  const router = useRouter()
  const [view, setView] = useState<View>("toCheck")
  const [supplier, setSupplier] = useState("")
  const [type, setType] = useState("")
  const [sort, setSort] = useState<Sort>("oldest")
  const all = useMemo(() => (view === "crossChecks" ? [] : queue[view]), [queue, view])
  const count = (v: View) => (v === "crossChecks" ? crossChecks.length : queue[v].length)
  const current = views.find((v) => v.view === view)!
  const suppliers = unique(all.flatMap((r) => r.documents.map((d) => d.supplier))).sort()
  const types = unique(all.flatMap((r) => r.documents.map((d) => d.type))).sort()

  const rows = useMemo(() => {
    const shown = all.filter(
      (r) => (!supplier || r.documents.some((d) => d.supplier === supplier)) && (!type || r.documents.some((d) => d.type === type)),
    )
    const time = (r: Row) => new Date(r.createdAt).getTime()
    const attention = (r: Row) => r.flagged + r.lowConfidence
    return [...shown].sort((a, b) =>
      sort === "oldest"
        ? time(a) - time(b)
        : sort === "newest"
          ? time(b) - time(a)
          : sort === "attention"
            ? attention(b) - attention(a) || time(a) - time(b)
            : a.toCheck - b.toCheck || time(a) - time(b),
    )
  }, [all, supplier, type, sort])

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-base-content/70">
        The extraction agent reads supplier documents into facts. Every fact waits here until a person compares it
        with the document; the ones the agent flagged or read with less than high confidence are called out. Pick a
        document to check its facts next to the file. Verifying or correcting a fact applies to every document filed
        with the same file.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="tabs tabs-box w-fit">
          {views.map((v) => (
            <button key={v.view} role="tab" type="button" aria-selected={view === v.view} className={`tab gap-2 ${view === v.view ? "tab-active" : ""}`} onClick={() => setView(v.view)}>
              <v.icon className="size-4" /> {v.label}
              <span className="badge badge-sm">{count(v.view)}</span>
            </button>
          ))}
        </div>
        {view !== "crossChecks" && all.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {suppliers.length > 1 && (
              <select className="select select-sm w-44" value={supplier} onChange={(e) => setSupplier(e.target.value)} aria-label="Supplier">
                <option value="">All suppliers</option>
                {suppliers.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
            {types.length > 1 && (
              <select className="select select-sm w-32" value={type} onChange={(e) => setType(e.target.value)} aria-label="Document type">
                <option value="">All types</option>
                {types.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
            <select className="select select-sm w-40" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
              <option value="oldest">Oldest first</option>
              <option value="newest">Newest first</option>
              {view === "toCheck" && <option value="fewest">Fewest left first</option>}
              {view === "toCheck" && <option value="attention">Flagged / less certain first</option>}
            </select>
          </div>
        )}
      </div>
      {view === "crossChecks" ? (
        <section className="overflow-hidden rounded-xl border border-base-300 bg-base-100">
          {crossChecks.length === 0 ? (
            <p className="p-6 text-center text-sm text-base-content/60">{current.empty}</p>
          ) : (
            <ul className="divide-y divide-base-300">
              {crossChecks.map((f, i) => <FindingRow key={i} finding={f} />)}
            </ul>
          )}
        </section>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-base-300 bg-base-100 p-6 text-center text-sm text-base-content/60">
          {all.length ? "No documents match these filters." : current.empty}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {rows.map((row) => <DocumentCard key={row.id} row={row} view={view} onChanged={() => router.refresh()} />)}
        </ul>
      )}
    </div>
  )
}

export default ReviewQueue
