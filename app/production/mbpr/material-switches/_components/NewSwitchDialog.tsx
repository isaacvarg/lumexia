"use client"

import { FormEvent, useState } from "react"
import { useRouter } from "next/navigation"
import { TbPlus } from "react-icons/tb"
import Dialog from "@/components/Dialog"
import useDialog from "@/hooks/useDialog"
import { createSwitches } from "../_actions/createSwitches"
import { SwitchFormOptions } from "../_actions/getFormOptions"

const NewSwitchDialog = ({ options }: { options: SwitchFormOptions }) => {
  const { showDialog } = useDialog()

  return (
    <>
      <Dialog.Root identifier="newMaterialSwitch">
        <Dialog.Title>Plan a Material Switch</Dialog.Title>
        <SwitchForm options={options} />
      </Dialog.Root>

      <button className="btn btn-primary" onClick={() => showDialog('newMaterialSwitch')}>
        <TbPlus className="size-5" />
        Plan Switch
      </button>
    </>
  )
}

type Scope = 'one' | 'all'

const SwitchForm = ({ options }: { options: SwitchFormOptions }) => {
  const router = useRouter()
  const { resetDialogContext } = useDialog()
  const [fromItemId, setFromItemId] = useState('')
  const [toItemLabel, setToItemLabel] = useState('')
  const [scope, setScope] = useState<Scope>('one')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [concentrations, setConcentrations] = useState<Record<string, string>>({})
  const [switchBy, setSwitchBy] = useState('')
  const [ownerId, setOwnerId] = useState(options.currentUserId)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const products = options.materials.find((m) => m.id === fromItemId)?.products ?? []

  const selectFor = (nextScope: Scope, nextProducts: typeof products) =>
    setSelectedIds(nextScope === 'all' ? nextProducts.filter((p) => !p.isPlanned).map((p) => p.id) : [])

  const handleFrom = (id: string) => {
    const nextProducts = options.materials.find((m) => m.id === id)?.products ?? []
    setFromItemId(id)
    setConcentrations(Object.fromEntries(nextProducts.map((p) => [p.id, String(p.concentration)])))
    selectFor(scope, nextProducts)
  }

  const handleScope = (nextScope: Scope) => {
    setScope(nextScope)
    selectFor(nextScope, products)
  }

  const handleProduct = (id: string, isSelected: boolean) => {
    if (scope === 'one') setSelectedIds([id])
    else setSelectedIds((prev) => isSelected ? [...prev, id] : prev.filter((p) => p !== id))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const toItem = options.items.find((i) => i.label === toItemLabel)
    if (!toItem) {
      setError('Choose the new material from the list.')
      return
    }

    setIsSaving(true)
    setError(null)
    try {
      const result = await createSwitches({
        fromItemId,
        toItemId: toItem.id,
        // the start of that day where the user is
        switchBy: switchBy ? new Date(`${switchBy}T00:00`).toISOString() : null,
        ownerId,
        notes,
        products: selectedIds.map((id) => ({ producesItemId: id, concentration: Number(concentrations[id]) })),
      })
      if (result.error) {
        setError(result.error)
        return
      }
      resetDialogContext()
      router.refresh()
    } catch {
      setError('The switch could not be saved. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium">Old material</span>
        <select required className="select w-full" value={fromItemId} onChange={(e) => handleFrom(e.target.value)}>
          <option value="" disabled>Select the material to replace</option>
          {options.materials.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-medium">New material</span>
        <input
          required
          list="switchMaterials"
          className="input w-full"
          placeholder="Type a name or code, then pick from the list"
          value={toItemLabel}
          onChange={(e) => setToItemLabel(e.target.value)}
        />
        <datalist id="switchMaterials">
          {options.items.map((i) => <option key={i.id} value={i.label} />)}
        </datalist>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-medium mb-1">Where to switch</legend>
        <label className="flex items-center gap-3">
          <input type="radio" name="scope" className="radio" checked={scope === 'one'} onChange={() => handleScope('one')} />
          Just one product
        </label>
        <label className="flex items-center gap-3">
          <input type="radio" name="scope" className="radio" checked={scope === 'all'} onChange={() => handleScope('all')} />
          Every product that uses it
        </label>
      </fieldset>

      {products.length > 0 && (
        <fieldset className="flex flex-col gap-2 rounded-lg border border-base-content/20 p-4">
          <legend className="font-medium px-1">
            {scope === 'one' ? 'Product' : 'Products (untick any to leave out)'} and new material % w/w
          </legend>
          {products.map((p) => {
            const isSelected = selectedIds.includes(p.id)
            return (
              <div key={p.id} className="flex items-center justify-between gap-4 min-h-10">
                <label className="flex items-center gap-3">
                  <input
                    type={scope === 'one' ? 'radio' : 'checkbox'}
                    name={scope === 'one' ? 'product' : undefined}
                    className={scope === 'one' ? 'radio radio-sm' : 'checkbox checkbox-sm'}
                    disabled={p.isPlanned}
                    checked={isSelected}
                    onChange={(e) => handleProduct(p.id, e.target.checked)}
                  />
                  <span>{p.name}{p.isPlanned && <span className="text-base-content/60"> (already planned)</span>}</span>
                </label>
                {isSelected && (
                  <input
                    type="number" min="0" max="100" step="any" required
                    aria-label={`New concentration for ${p.name}`}
                    className="input w-28 shrink-0"
                    value={concentrations[p.id] ?? ''}
                    onChange={(e) => setConcentrations((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  />
                )}
              </div>
            )
          })}
        </fieldset>
      )}

      <label className="flex flex-col gap-1">
        <span className="font-medium">Switch by (optional)</span>
        <input type="date" className="input w-full" value={switchBy} onChange={(e) => setSwitchBy(e.target.value)} />
        <span className="text-sm text-base-content/70">
          The switch is due when the old material can&apos;t cover a batch. With a date, it&apos;s also due from that day,
          even if stock is left.
        </span>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Owner</span>
        <select required className="select w-full" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          {options.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Notes (optional)</span>
        <textarea className="textarea w-full" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>

      {error && <p role="alert" className="text-error">{error}</p>}

      <div className="flex justify-end gap-3">
        <button type="button" className="btn" onClick={resetDialogContext}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={isSaving || selectedIds.length === 0}>
          {selectedIds.length > 1 ? `Plan ${selectedIds.length} switches` : 'Plan switch'}
        </button>
      </div>
    </form>
  )
}

export default NewSwitchDialog
