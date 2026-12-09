'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  TbAlertTriangle,
  TbArrowBackUp,
  TbArrowLeft,
  TbArrowRight,
  TbCheck,
  TbChecks,
  TbCircleCheck,
  TbCircleDashed,
  TbFlag,
  TbKeyboard,
  TbLayoutSidebarRightCollapse,
  TbLayoutSidebarRightExpand,
  TbPencil,
  TbUser,
  TbX,
} from "react-icons/tb"
import {
  getExtractionReviewView,
  revertExtractedFactOverride,
  unverifyExtractedFact,
  unverifyExtractedFacts,
  verifyExtractedFact,
  verifyExtractedFacts,
  type ExtractionReviewView,
} from "@/actions/documentExtractions"
import DocumentViewer, { type ViewerMark, type ViewerTarget } from "@/components/DocumentExtractions/DocumentViewer"
import { FullText, History } from "@/components/DocumentExtractions/ExtractionPanel"
import OverrideForm from "@/components/DocumentExtractions/OverrideForm"
import { factText, MethodBadge, pageLabel } from "@/components/DocumentExtractions/presentation"
import type { FactShape } from "@/components/DocumentExtractions/FactValueForm"
import type { PageBox } from "@/lib/documentExtractions/types"
import { slugify } from "@/utils/slug"

// The extraction review screen: one document's facts, a part at a time, next to the document itself. A person
// picks a fact and sees where on the page it comes from, then verifies it, corrects it, or approves the part.

type Fact = ExtractionReviewView["extraction"]["facts"][number]
type Mode = "toCheck" | "all"
type Result = { ok: true } | { ok: false; error: string }
type Toast = { message: string; tone: "success" | "error"; undo?: () => void }

const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString() : "")
const itemHref = (item: { id: string; name: string }) => `/inventory/items/${slugify(item.name)}?id=${item.id}&tab=files`

const isActive = (f: Fact) => !("state" in f) || f.state === undefined || f.state === "active"
const isHuman = (f: Fact) => f.method === "human"
// a fact a person still has to check: anything the agent read that nobody verified. "Approve all" verifies these.
const isOpen = (f: Fact) => isActive(f) && !f.verified && !isHuman(f)
const isUnverified = isOpen
// facts to look at most carefully: the agent asked for a check, or wasn't sure of its reading
const isFlagged = (f: Fact) => f.needsHumanCheck && !isHuman(f)
const isUncertain = (f: Fact) => f.confidence !== "high" && !isHuman(f)
const needsAttention = (f: Fact) => isOpen(f) && (isFlagged(f) || isUncertain(f))

const usePersisted = <T,>(key: string, fallback: T) => {
  const [value, setValue] = useState<T>(fallback)
  useEffect(() => {
    const stored = window.localStorage.getItem(key)
    if (stored !== null) setValue(JSON.parse(stored) as T)
  }, [key])
  const set = useCallback((next: T) => {
    setValue(next)
    window.localStorage.setItem(key, JSON.stringify(next))
  }, [key])
  return [value, set] as const
}

const typing = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
}

const shortcuts: [string, string][] = [
  ["j / ↓", "Next fact"],
  ["k / ↑", "Previous fact"],
  ["v", "Verify, then go to the next fact"],
  ["u", "Undo the check"],
  ["e", "Correct"],
  ["a", "Approve all in this part"],
  ["] / [", "Next / previous part"],
  ["p", "Show or hide the document"],
  ["n", "Next document"],
]

const StatusIcon = ({ fact }: { fact: Fact }) => {
  if (isHuman(fact)) return <TbUser className="size-4 shrink-0 text-info" title="Entered by a person" />
  if (fact.verified) return <TbCircleCheck className="size-4 shrink-0 text-success" title="Verified" />
  if (needsAttention(fact)) {
    const why = [isFlagged(fact) && "the agent asked for a check", isUncertain(fact) && `read with ${fact.confidence} confidence`].filter(Boolean).join("; ")
    return <TbAlertTriangle className={`size-4 shrink-0 ${fact.confidence === "low" ? "text-error" : "text-warning"}`} title={`Check carefully: ${why}`} />
  }
  return <TbCircleDashed className="size-4 shrink-0 text-base-content/40" title="Not checked yet" />
}

// Why the agent wants a closer look, as badges: its flag and its confidence.
const AttentionBadges = ({ fact }: { fact: Fact }) => (
  <>
    {isFlagged(fact) && !fact.verified && (
      <span className="badge badge-warning badge-xs gap-1" title="The agent asked a person to check this"><TbFlag className="size-3" />Flagged</span>
    )}
    {isUncertain(fact) && (
      <span className={`badge badge-xs ${fact.confidence === "low" ? "badge-error" : "badge-warning"} ${fact.verified ? "badge-soft" : ""}`} title="How sure the agent was of its reading">
        {fact.confidence} confidence
      </span>
    )}
  </>
)

// Amber edge and tint for a fact still waiting that the agent flagged or wasn't sure of.
const attentionClass = (f: Fact) => (!needsAttention(f) ? "" : f.confidence === "low" ? "border-l-4 border-l-error bg-error/5" : "border-l-4 border-l-warning bg-warning/10")

type FactActions = {
  busy: boolean
  editing: boolean
  onVerify: () => void
  onUnverify: () => void
  onEdit: () => void
  onRevert: () => void
}

const ActionButtons = ({ fact, shape, a }: { fact: Fact; shape?: FactShape; a: FactActions }) => (
  <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
    {!isHuman(fact) && !fact.verified && (
      <button type="button" className="btn btn-success btn-xs" disabled={a.busy} onClick={a.onVerify} title="It matches the document (v)">
        <TbCheck /> Verify
      </button>
    )}
    {!isHuman(fact) && fact.verified && (
      <button type="button" className="btn btn-ghost btn-xs" disabled={a.busy} onClick={a.onUnverify} title="Undo your check (u)">
        <TbX /> Unverify
      </button>
    )}
    {shape && !a.editing && (
      <button type="button" className="btn btn-ghost btn-xs" disabled={a.busy} onClick={a.onEdit} title="Correct what the agent read (e)">
        <TbPencil /> Correct
      </button>
    )}
    {isHuman(fact) && (
      <button type="button" className="btn btn-ghost btn-xs" disabled={a.busy} onClick={a.onRevert} title="Remove your correction and restore the agent's reading">
        <TbArrowBackUp /> Revert
      </button>
    )}
  </div>
)

const Provenance = ({ fact, replaced }: { fact: Fact; replaced?: Fact }) => {
  const page = pageLabel(fact.page)
  return (
    <>
      <div className="text-xs text-base-content/60">
        {page && <span className="mr-1 font-medium">{page}</span>}
        <q className="italic">{fact.quote}</q>
      </div>
      {replaced && <div className="text-xs text-base-content/50">The agent read: <span className="line-through">{factText({ kind: replaced.kind, value: replaced.value, printed: replaced.printed })}</span></div>}
      {fact.verified && <div className="text-xs text-success">{isHuman(fact) ? "Corrected" : "Verified"} by {fact.verified.by ?? "someone"} {day(fact.verified.at)}</div>}
    </>
  )
}

// A single fact: the value the agent read, where it read it, and what to do about it.
const FactCard = ({
  fact,
  replaced,
  shape,
  selected,
  onSelect,
  a,
  onEdited,
}: {
  fact: Fact
  replaced?: Fact
  shape?: FactShape
  selected: boolean
  onSelect: () => void
  a: FactActions
  onEdited: (saved: boolean) => void
}) => (
  <li
    data-fact={fact.id}
    onClick={onSelect}
    className={`flex cursor-pointer flex-col gap-2 rounded-lg border p-3 transition ${selected ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-base-300 bg-base-100 hover:border-base-content/30"} ${attentionClass(fact)}`}
  >
    <div className="flex items-start gap-3">
      <StatusIcon fact={fact} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-base-content/50">{fact.label}</span>
          <MethodBadge method={fact.method} />
          <AttentionBadges fact={fact} />
        </div>
        <div className="text-base font-medium">
          {"component" in fact && fact.component && (
            <span className="text-base-content/70">{fact.component.name ?? fact.component.cas}{fact.component.name && fact.component.cas && ` · ${fact.component.cas}`}: </span>
          )}
          {factText({ kind: fact.kind, value: fact.value, printed: fact.printed }) || <span className="text-base-content/40">—</span>}
        </div>
        <Provenance fact={fact} replaced={replaced} />
      </div>
      <ActionButtons fact={fact} shape={shape} a={a} />
    </div>
    {a.editing && shape && <OverrideForm fact={fact} shape={shape} onDone={onEdited} autoFocus />}
  </li>
)

const columnsOf = (shape: FactShape | undefined, facts: Fact[]) => {
  const named = shape?.valueSchema.columns?.map((c) => c.name)
  const seen = named ?? Array.from(new Set(facts.flatMap((f) => (f.value && typeof f.value === "object" ? Object.keys(f.value) : []))))
  return seen.filter((c) => !/_(min|max|value)$/.test(c))
}

const cell = (v: unknown) => (v === undefined || v === null || v === "" ? "—" : Array.isArray(v) ? v.join(", ") : String(v))

// A table key (composition, hazard statements…) as a table, one fact per row.
const RowTable = ({
  facts,
  label,
  shape,
  selectedId,
  onSelect,
  actions,
  replacedOf,
  onEdited,
}: {
  facts: Fact[]
  label: string
  shape?: FactShape
  selectedId: string | null
  onSelect: (id: string) => void
  actions: (f: Fact) => FactActions
  replacedOf: (f: Fact) => Fact | undefined
  onEdited: (saved: boolean) => void
}) => {
  const columns = columnsOf(shape, facts)
  return (
    <section className="overflow-hidden rounded-lg border border-base-300 bg-base-100">
      <h3 className="border-b border-base-300 bg-base-200/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-base-content/60">
        {label} <span className="font-normal normal-case">· {facts.length} row{facts.length === 1 ? "" : "s"}</span>
      </h3>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-6" />
              {columns.map((c) => <th key={c} className="capitalize">{c.replace(/_/g, " ")}</th>)}
              <th className="w-px" />
            </tr>
          </thead>
          <tbody>
            {facts.map((f) => {
              const value = (f.value ?? {}) as Record<string, unknown>
              const a = actions(f)
              const selected = selectedId === f.id
              return (
                <FragmentRow key={f.id} colSpan={columns.length + 2} editing={a.editing && !!shape} form={shape && <OverrideForm fact={f} shape={shape} onDone={onEdited} autoFocus />}>
                  <tr
                    data-fact={f.id}
                    onClick={() => onSelect(f.id)}
                    className={`cursor-pointer align-top ${selected ? "bg-primary/10" : needsAttention(f) ? (f.confidence === "low" ? "bg-error/5" : "bg-warning/10") : "hover:bg-base-200/60"}`}
                  >
                    <td className={needsAttention(f) ? `border-l-4 ${f.confidence === "low" ? "border-l-error" : "border-l-warning"}` : ""}><StatusIcon fact={f} /></td>
                    {columns.map((c) => <td key={c} className="whitespace-nowrap">{cell(value[c])}</td>)}
                    <td><ActionButtons fact={f} shape={shape} a={a} /></td>
                  </tr>
                  {selected && (
                    <tr className="bg-primary/5">
                      <td />
                      <td colSpan={columns.length + 1} className="pt-0">
                        <div className="mb-1 flex gap-1">
                          <MethodBadge method={f.method} />
                          <AttentionBadges fact={f} />
                        </div>
                        <Provenance fact={f} replaced={replacedOf(f)} />
                      </td>
                    </tr>
                  )}
                </FragmentRow>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const FragmentRow = ({ children, editing, form, colSpan }: { children: React.ReactNode; editing: boolean; form: React.ReactNode; colSpan: number }) => (
  <>
    {children}
    {editing && (
      <tr>
        <td colSpan={colSpan}>{form}</td>
      </tr>
    )}
  </>
)

const ReviewScreen = ({ initial, nextId, waiting }: { initial: ExtractionReviewView; nextId: string | null; waiting: number }) => {
  const router = useRouter()
  const [view, setView] = useState(initial)
  // file links stay as first signed, so refreshing the facts never reloads the document
  const files = initial.files
  const file = files[0]
  const extraction = view.extraction
  const [mode, setMode] = usePersisted<Mode>("extractionReview.mode", "toCheck")
  const [showDocument, setShowDocument] = usePersisted("extractionReview.document", true)
  const [split, setSplit] = usePersisted("extractionReview.split", 0.45)
  const [part, setPart] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
  const [help, setHelp] = useState(false)
  const layout = useRef<HTMLDivElement>(null)

  const facts = extraction.facts
  // facts already verified (or entered by people) when the screen opened. "To check" leaves them out; facts
  // checked while it's open stay where they are, so the list doesn't jump.
  const [doneOnOpen] = useState(() => new Set(initial.extraction.facts.filter((f) => f.verified || f.method === "human").map((f) => f.id)))
  const byId = useMemo(() => new Map(facts.map((f) => [f.id, f])), [facts])
  const replacedOf = useCallback((f: Fact) => ("replacesFactId" in f && f.replacesFactId ? byId.get(f.replacesFactId) : undefined), [byId])

  // what's on screen: in "to check", every fact that was waiting when the screen opened, with corrections made since
  const shown = useMemo(() => facts.filter((f) => isActive(f) && (mode === "all" || !doneOnOpen.has(f.id))), [facts, mode, doneOnOpen])

  const parts = useMemo(() => {
    const map = new Map<string, Fact[]>()
    for (const f of shown) map.set(f.group, [...(map.get(f.group) ?? []), f])
    return Array.from(map.entries()).map(([name, list]) => ({ name, facts: list, open: list.filter(isOpen).length, attention: list.filter(needsAttention).length, unverified: list.filter(isUnverified) }))
  }, [shown])

  const total = facts.filter(isActive).length
  const open = facts.filter(isOpen).length
  const current = parts.find((p) => p.name === part) ?? parts.find((p) => p.open > 0) ?? parts[0]
  const partFacts = useMemo(() => current?.facts ?? [], [current])

  // keep a part and a fact picked as the lists change
  useEffect(() => {
    if (current && current.name !== part) setPart(current.name)
  }, [current, part])
  useEffect(() => {
    if (!partFacts.length) return
    if (!selectedId || !partFacts.some((f) => f.id === selectedId)) setSelectedId((partFacts.find(needsAttention) ?? partFacts.find(isOpen) ?? partFacts[0]).id)
  }, [partFacts, selectedId])

  // the picked fact scrolls into view when the keyboard moves to it
  useEffect(() => {
    if (selectedId) document.querySelector(`[data-fact="${selectedId}"]`)?.scrollIntoView({ block: "nearest" })
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.undo ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const reload = useCallback(async () => {
    const next = await getExtractionReviewView(initial.extraction.id)
    if (next.found) setView((v) => ({ ...next, files: v.files }))
    else router.refresh()
  }, [initial.extraction.id, router])

  // shows a change at once, saves it, and puts things back if saving fails
  const run = useCallback(
    async (ids: string[], optimistic: (f: Fact) => Fact, save: () => Promise<Result>, after?: () => void) => {
      const before = view
      setBusy((b) => new Set([...Array.from(b), ...ids]))
      setView((v) => ({ ...v, extraction: { ...v.extraction, facts: v.extraction.facts.map((f) => (ids.includes(f.id) ? optimistic(f) : f)) } }))
      after?.()
      const result = await save()
      setBusy((b) => new Set(Array.from(b).filter((id) => !ids.includes(id))))
      if (!result.ok) {
        setView(before)
        setToast({ message: result.error, tone: "error" })
        return false
      }
      await reload()
      return true
    },
    [view, reload],
  )

  const verified = (f: Fact): Fact => ({ ...f, verified: { by: "you", at: new Date().toISOString() } })
  const unverified = (f: Fact): Fact => ({ ...f, verified: null })

  const nextFactAfter = useCallback(
    (id: string) => {
      const at = partFacts.findIndex((f) => f.id === id)
      return partFacts.slice(at + 1).find(isOpen) ?? partFacts.find((f) => f.id !== id && isOpen(f)) ?? null
    },
    [partFacts],
  )

  const verify = (f: Fact, advance = false) => {
    if (!isUnverified(f)) return
    const next = advance ? nextFactAfter(f.id) : null
    run([f.id], verified, () => verifyExtractedFact(f.id), () => next && setSelectedId(next.id))
  }
  const unverify = (f: Fact) => f.verified && !isHuman(f) && run([f.id], unverified, () => unverifyExtractedFact(f.id))
  const revert = (f: Fact) => isHuman(f) && run([f.id], (x) => x, () => revertExtractedFactOverride(f.id))

  const nextPartAfter = (name: string) => {
    const at = parts.findIndex((p) => p.name === name)
    return [...parts.slice(at + 1), ...parts.slice(0, at)].find((p) => p.open > 0 && p.name !== name) ?? null
  }

  const approvePart = async () => {
    if (!current || !current.unverified.length) return
    const ids = current.unverified.map((f) => f.id)
    const name = current.name
    const next = nextPartAfter(name)
    const ok = await run(ids, verified, () => verifyExtractedFacts(ids), () => {
      if (next) {
        setPart(next.name)
        setSelectedId(null)
      }
    })
    if (ok) {
      setToast({
        message: `Approved ${ids.length} fact${ids.length === 1 ? "" : "s"} in ${name}`,
        tone: "success",
        undo: () => {
          setToast(null)
          setPart(name)
          run(ids, unverified, () => unverifyExtractedFacts(ids))
        },
      })
    }
  }

  const actionsFor = (f: Fact): FactActions => ({
    busy: busy.has(f.id),
    editing: editingId === f.id,
    onVerify: () => verify(f, selectedId === f.id),
    onUnverify: () => unverify(f),
    onEdit: () => {
      setSelectedId(f.id)
      setEditingId(f.id)
    },
    onRevert: () => revert(f),
  })

  const onEdited = (saved: boolean) => {
    setEditingId(null)
    if (saved) {
      setToast({ message: "Correction saved", tone: "success" })
      reload()
    }
  }

  const goNext = useCallback(() => nextId && router.push(`/quality/documents/extractions/${nextId}`), [nextId, router])

  // keyboard
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e: KeyboardEvent) => {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === "Escape") {
      setEditingId(null)
      setHelp(false)
      return
    }
    if (editingId) return
    const at = partFacts.findIndex((f) => f.id === selectedId)
    const selected = at >= 0 ? partFacts[at] : null
    const partAt = parts.findIndex((p) => p.name === current?.name)
    const handled = (() => {
      switch (e.key) {
        case "j":
        case "ArrowDown":
          if (partFacts[at + 1]) setSelectedId(partFacts[at + 1].id)
          return true
        case "k":
        case "ArrowUp":
          if (at > 0) setSelectedId(partFacts[at - 1].id)
          return true
        case "v":
          if (selected) verify(selected, true)
          return true
        case "u":
          if (selected) unverify(selected)
          return true
        case "e":
        case "c":
          if (selected && view.definitions[selected.key]) setEditingId(selected.id)
          return true
        case "a":
          approvePart()
          return true
        case "]":
          if (parts[partAt + 1]) setPart(parts[partAt + 1].name)
          return true
        case "[":
          if (partAt > 0) setPart(parts[partAt - 1].name)
          return true
        case "p":
          setShowDocument(!showDocument)
          return true
        case "n":
          goNext()
          return true
        case "?":
          setHelp((h) => !h)
          return true
      }
      return false
    })()
    if (handled) e.preventDefault()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // dragging the divider between the facts and the document
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault()
    const box = layout.current?.getBoundingClientRect()
    if (!box) return
    const move = (ev: PointerEvent) => setSplit(Math.min(0.75, Math.max(0.25, (box.right - ev.clientX) / box.width)))
    const up = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
  }

  const selected = selectedId ? byId.get(selectedId) ?? null : null
  const target: ViewerTarget | null = useMemo(
    () => (selected ? { id: selected.id, page: selected.page.index, box: (selected.page as { box?: PageBox }).box, quote: selected.quote, pageLabel: pageLabel(selected.page) } : null),
    [selected],
  )
  const marks: ViewerMark[] = useMemo(
    () =>
      partFacts.flatMap((f) => {
        const box = (f.page as { box?: PageBox }).box
        return box && f.page.index !== null ? [{ id: f.id, page: f.page.index, box }] : []
      }),
    [partFacts],
  )

  // facts of one key together; table keys as a table
  const blocks = useMemo(() => {
    const out: { key: string; label: string; kind: string; facts: Fact[] }[] = []
    for (const f of partFacts) {
      const last = out[out.length - 1]
      if (last && last.key === f.key) last.facts.push(f)
      else out.push({ key: f.key, label: f.label, kind: f.kind, facts: [f] })
    }
    return out
  }, [partFacts])

  const items = Array.from(new Map(files.map((f) => [f.item.id, f.item])).values())
  const done = total - open
  const conflicts = "conflicts" in extraction && Array.isArray(extraction.conflicts) ? (extraction.conflicts as { key: string; reason: string; previousValue: unknown; newValue?: unknown }[]) : []

  return (
    <div className="flex flex-col gap-4">
      {/* header */}
      <div className="flex flex-wrap items-start gap-3">
        <Link href="/quality/documents/extractions" className="btn btn-ghost btn-sm btn-square" aria-label="Back to the review queue" title="Back to the review queue">
          <TbArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold leading-tight">
            {items.map((item, i) => (
              <span key={item.id}>{i > 0 && ", "}<Link href={itemHref(item)} className="link-hover">{item.name}</Link></span>
            ))}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {file ? <>{file.type} · {file.name}{file.supplier && ` · ${file.supplier}`}</> : "No current document is filed with this file"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {total > 0 && (
            <div className="flex w-44 flex-col gap-1">
              <div className="flex justify-between text-xs"><span>{done} of {total} checked</span>{open > 0 && <span className="text-warning">{open} left</span>}</div>
              <progress className="progress progress-success h-1.5" value={done} max={total} />
            </div>
          )}
          <div className="join">
            <button type="button" className={`btn btn-sm join-item ${mode === "toCheck" ? "btn-active" : ""}`} onClick={() => setMode("toCheck")}>To check</button>
            <button type="button" className={`btn btn-sm join-item ${mode === "all" ? "btn-active" : ""}`} onClick={() => setMode("all")}>All facts</button>
          </div>
          {file && (
            <button type="button" className="btn btn-sm" onClick={() => setShowDocument(!showDocument)} title="Show or hide the document (p)">
              {showDocument ? <TbLayoutSidebarRightCollapse className="size-4" /> : <TbLayoutSidebarRightExpand className="size-4" />}
              {showDocument ? "Hide document" : "Show document"}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={() => setHelp((h) => !h)} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
            <TbKeyboard className="size-5" />
          </button>
          {nextId && (
            <button type="button" className={`btn btn-sm ${open === 0 ? "btn-primary" : ""}`} onClick={goNext} title="Next document (n)">
              Next document <TbArrowRight />
            </button>
          )}
        </div>
      </div>

      {help && (
        <div className="rounded-lg border border-base-300 bg-base-100 p-3 text-sm">
          <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-3">
            {shortcuts.map(([k, what]) => (
              <li key={k} className="flex gap-2"><kbd className="kbd kbd-sm">{k}</kbd> <span className="text-base-content/70">{what}</span></li>
            ))}
          </ul>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="rounded-lg bg-warning/10 p-3 text-sm">
          <p className="font-medium">A re-read changed facts people had verified:</p>
          <ul className="list-inside list-disc text-xs">
            {conflicts.map((c, i) => (
              <li key={i}>{c.key}: {JSON.stringify(c.previousValue)} {c.reason === "changed" ? `→ ${JSON.stringify(c.newValue)}` : "no longer found"}</li>
            ))}
          </ul>
        </div>
      )}

        <div
          ref={layout}
          className={`grid grid-cols-1 gap-4 ${showDocument && file ? "lg:grid-cols-[14rem_minmax(0,1fr)_0.75rem_var(--doc)]" : "lg:grid-cols-[14rem_minmax(0,1fr)]"}`}
          style={{ ["--doc" as string]: `${Math.round(split * 100)}%` }}
        >
          {/* parts */}
          <nav className="flex flex-col gap-3 lg:sticky lg:top-4 lg:self-start" aria-label="Parts">
            {parts.length === 0 ? (
              <p className="text-sm text-base-content/60">Nothing to show.</p>
            ) : (
              <ul className="flex gap-1 overflow-x-auto lg:flex-col">
                {parts.map((p) => (
                  <li key={p.name}>
                    <button
                      type="button"
                      onClick={() => { setPart(p.name); setSelectedId(null) }}
                      className={`flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm ${current?.name === p.name ? "bg-primary text-primary-content" : "hover:bg-base-200"}`}
                    >
                      {p.open === 0 ? <TbCircleCheck className={`size-4 shrink-0 ${current?.name === p.name ? "" : "text-success"}`} /> : <TbCircleDashed className="size-4 shrink-0" />}
                      <span className="flex-1 truncate" title={p.name}>{p.name}</span>
                      {p.attention > 0 && <TbAlertTriangle className={`size-4 shrink-0 ${current?.name === p.name ? "" : "text-warning"}`} title={`${p.attention} flagged or less certain`} />}
                      {p.open > 0 && <span className={`badge badge-sm ${current?.name === p.name ? "" : "badge-ghost"}`}>{p.open}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <details className="hidden rounded-lg border border-base-300 bg-base-100 p-2 text-xs lg:block">
              <summary className="cursor-pointer font-medium">About this reading</summary>
              <div className="mt-2 flex flex-col gap-2">
                <p className="text-base-content/60">
                  {extraction.extractor.name}{extraction.extractor.version && ` ${extraction.extractor.version}`}
                  {extraction.extractor.model && ` (${extraction.extractor.model})`} · {day(extraction.createdAt)}
                </p>
                {extraction.methods.length > 0 && <div className="flex flex-wrap gap-1">{extraction.methods.map((m) => <MethodBadge key={m} method={m} />)}</div>}
                {items.length > 1 && <p className="text-base-content/60">Same file for {items.map((i) => i.name).join(", ")}; checks apply to all.</p>}
                {extraction.completeness.missingRequired.length > 0 && <p className="text-warning">Not captured: {extraction.completeness.missingRequired.join(", ")}</p>}
                {extraction.notes && <p className="whitespace-pre-wrap rounded bg-base-200 p-2">{extraction.notes}</p>}
                <FullText extractionId={extraction.id} />
                {view.history && <History history={view.history} />}
              </div>
            </details>
          </nav>

          {/* facts of the part */}
          <main className="flex min-w-0 flex-col gap-3">
            {open === 0 && total > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
                <TbCircleCheck className="size-5 text-success" />
                <span className="flex-1">Every fact is checked.</span>
                {nextId ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={goNext}>Next document <TbArrowRight /> <span className="badge badge-sm">{waiting}</span></button>
                ) : (
                  <Link href="/quality/documents/extractions" className="btn btn-sm">Back to the queue</Link>
                )}
              </div>
            )}
            {current && (
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{current.name}</h2>
                <span className="text-sm text-base-content/60">
                  {current.open > 0 ? `${current.open} of ${current.facts.length} left to check` : `${current.facts.length} fact${current.facts.length === 1 ? "" : "s"}, all checked`}
                </span>
                {current.attention > 0 && (
                  <span className="badge badge-warning badge-soft badge-sm gap-1"><TbAlertTriangle className="size-3" />{current.attention} flagged or less certain</span>
                )}
                <button
                  type="button"
                  className="btn btn-success btn-sm ml-auto"
                  disabled={!current.unverified.length}
                  onClick={approvePart}
                  title="Verify every unchecked fact in this part (a)"
                >
                  <TbChecks /> Approve all{current.unverified.length > 0 && ` (${current.unverified.length})`}
                </button>
              </div>
            )}
            <ul className="flex flex-col gap-2">
              {blocks.map((b) =>
                b.kind === "row" ? (
                  <li key={`${b.key}-${b.facts[0].id}`}>
                    <RowTable
                      facts={b.facts}
                      label={b.label}
                      shape={view.definitions[b.key]}
                      selectedId={selectedId}
                      onSelect={setSelectedId}
                      actions={actionsFor}
                      replacedOf={replacedOf}
                      onEdited={onEdited}
                    />
                  </li>
                ) : (
                  b.facts.map((f) => (
                    <FactCard
                      key={f.id}
                      fact={f}
                      replaced={replacedOf(f)}
                      shape={view.definitions[f.key]}
                      selected={selectedId === f.id}
                      onSelect={() => setSelectedId(f.id)}
                      a={actionsFor(f)}
                      onEdited={onEdited}
                    />
                  ))
                ),
              )}
            </ul>
          </main>

          {/* the document */}
          {showDocument && file && (
            <>
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize the document"
                onPointerDown={startResize}
                className="group hidden cursor-col-resize justify-center lg:sticky lg:top-4 lg:flex lg:h-[calc(100vh-2rem)]"
              >
                <div className="h-full w-1 rounded bg-base-300 group-hover:bg-primary/60" />
              </div>
              <aside className="h-[70vh] overflow-hidden rounded-xl border border-base-300 bg-base-100 lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)]">
                <DocumentViewer url={file.url} mimeType={file.mimeType} name={file.name} target={target} marks={marks} onPick={setSelectedId} />
              </aside>
            </>
          )}
        </div>

      {toast && (
        <div className="toast toast-end z-50">
          <div className={`alert ${toast.tone === "error" ? "alert-error" : "alert-success"} shadow-lg`}>
            <span>{toast.message}</span>
            {toast.undo && <button type="button" className="btn btn-sm" onClick={toast.undo}>Undo</button>}
          </div>
        </div>
      )}
    </div>
  )
}

export default ReviewScreen
