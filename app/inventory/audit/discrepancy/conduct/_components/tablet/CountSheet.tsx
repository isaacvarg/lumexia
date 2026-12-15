'use client'

import { emptyCount, isSameCount, pressKey, toCount, typeKey } from "@/lib/discrepancyAudit/countEntry"
import { toFracitonalDigits } from "@/utils/data/toFractionalDigits"
import { useEffect, useRef, useState } from "react"
import { TbBackspace } from "react-icons/tb"
import Sheet from "../../../_components/tablet/Sheet"

const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'Backspace']

interface CountSheetProps {
  title: string
  uom: string
  saveLabel: string
  // omitted when the lot has no record yet
  recorded?: number
  onSave: (count: number) => Promise<boolean>
  onClose: () => void
}

// The number is not an <input> on purpose: it keeps the tablet's own keyboard from covering the screen.
const CountSheet = ({ title, uom, saveLabel, recorded, onSave, onClose }: CountSheetProps) => {

  const [entry, setEntry] = useState(emptyCount)
  const [isSaving, setIsSaving] = useState(false)
  // shown here because a toast would cover the save button
  const [problem, setProblem] = useState<string | null>(null)

  const count = toCount(entry)
  const isNewLot = recorded === undefined
  const canSave = count !== null && !isSaving && (!isNewLot || count > 0)

  const save = async (value: number) => {
    if (isSaving) return
    setIsSaving(true)
    setProblem(null)
    const isSaved = await onSave(value)
    if (isSaved) {
      onClose()
      return
    }
    setIsSaving(false)
    setProblem('Count not saved. Check the connection and try again.')
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (isSaving || event.ctrlKey || event.metaKey || event.altKey) return

    if (event.key === 'Enter') {
      if (entry.isScan) {
        event.preventDefault()
        setEntry({ ...emptyCount, value: entry.value })
        setProblem('Finish this count first, then scan the next label.')
        return
      }
      // a button reached with the Tab key keeps its normal Enter
      if (document.activeElement instanceof HTMLButtonElement) return
      event.preventDefault()
      if (canSave) save(count)
      return
    }

    if (event.key === 'Backspace' || (event.key.length === 1 && event.key !== ' ')) {
      setEntry((prev) => typeKey(prev, event.key, Date.now()))
    }
  }

  const handlerRef = useRef(handleKeyDown)
  useEffect(() => { handlerRef.current = handleKeyDown })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handlerRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const difference = count === null || recorded === undefined ? null : count - recorded

  const getHint = () => {
    if (isNewLot) return 'Enter the quantity on the shelf.'
    if (difference === null) return `On record: ${toFracitonalDigits.weight(recorded)} ${uom}`
    if (isSameCount(difference, 0)) return 'Matches the record'
    return `${toFracitonalDigits.weight(Math.abs(difference))} ${uom} ${difference > 0 ? 'more' : 'less'} than on record`
  }

  return (
    <Sheet title={title} onClose={() => { if (!isSaving) onClose() }}>

      <div className="rounded-xl bg-base-200 px-5 py-3" aria-live="polite">
        <p className="flex items-baseline justify-end gap-x-2">
          <span className={`text-4xl font-semibold tabular-nums wrap-anywhere ${entry.value ? '' : 'text-base-content/40'}`}>{entry.value || '0'}</span>
          <span className="text-xl">{uom}</span>
        </p>
        <p className="text-right text-base text-base-content/80">{getHint()}</p>
        {problem && <p className="text-right text-base font-medium text-error">{problem}</p>}
      </div>

      {/* preventing the default keeps focus off the keys, so Enter always means save */}
      <div className="grid grid-cols-3 gap-2" onMouseDown={(event) => event.preventDefault()}>
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            disabled={isSaving}
            aria-label={key === 'Backspace' ? 'Delete last digit' : key === '.' ? 'Decimal point' : key}
            className="btn h-14 text-2xl font-medium"
            onClick={() => setEntry((prev) => pressKey(prev, key))}
          >
            {key === 'Backspace' ? <TbBackspace /> : key}
          </button>
        ))}
      </div>

      <div className="flex gap-x-3">
        {!isNewLot && (
          <button type="button" className="btn btn-error btn-outline h-16 text-lg" disabled={isSaving} onClick={() => save(0)}>
            Lot is empty
          </button>
        )}
        <button type="button" className="btn btn-primary h-16 grow text-lg" disabled={!canSave} onClick={() => { if (count !== null) save(count) }}>
          {isSaving ? 'Saving…' : saveLabel}
        </button>
      </div>
    </Sheet>
  )
}

export default CountSheet
