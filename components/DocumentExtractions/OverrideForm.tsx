'use client'
import { useState } from "react"
import { overrideExtractedFact } from "@/actions/documentExtractions"
import FactValueForm, { FactShape } from "./FactValueForm"

// A person's correction of what the agent read: the right value, its unit, and why the agent's reading was wrong.

type CorrectableFact = { id: string; value: unknown; unit?: string | null }

const OverrideForm = ({ fact, shape, onDone, autoFocus }: { fact: CorrectableFact; shape: FactShape; onDone: (saved: boolean) => void; autoFocus?: boolean }) => {
  const [value, setValue] = useState<unknown>(fact.value)
  const [unit, setUnit] = useState(fact.unit ?? "")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const hasUnit = !!shape.unitFamily || (shape.kind === "scalar" && shape.valueSchema.type === "number")

  const save = async () => {
    setSaving(true)
    setError(null)
    const result = await overrideExtractedFact(fact.id, { value, unit: hasUnit ? unit : undefined, reason })
    setSaving(false)
    if (result.ok) onDone(true)
    else setError(result.error)
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-base-300 bg-base-200/50 p-3" onClick={(e) => e.stopPropagation()}>
      <FactValueForm shape={shape} value={value} onChange={setValue} />
      {hasUnit && (
        <label className="flex items-center gap-2 text-sm">
          <span className="text-base-content/60">Unit</span>
          <input className="input input-sm w-32" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </label>
      )}
      <input className="input input-sm w-full" autoFocus={autoFocus} value={reason} onChange={(e) => setReason(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && reason.trim() && !saving) save(); if (e.key === "Escape") onDone(false) }} placeholder="Why it's wrong, e.g. the agent read the °F figure as °C" />
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDone(false)}>Cancel</button>
        <button type="button" className="btn btn-primary btn-sm" disabled={saving || !reason.trim()} onClick={save}>
          {saving && <span className="loading loading-spinner loading-xs" />} Save correction
        </button>
      </div>
    </div>
  )
}

export default OverrideForm
