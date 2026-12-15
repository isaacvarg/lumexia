"use client"

import { useState } from "react"
import { TbAlertTriangle } from "react-icons/tb"
import { MaterialSwitchBlocked } from "@/lib/materialSwitch/result"

const pounds = (n: number) => `${Math.round(Math.max(0, n) * 100) / 100} lb`

type Props = {
  result: MaterialSwitchBlocked
  onBack: () => void
  onOverride: (reason: string) => Promise<void>
}

// Shown instead of creating or queueing a batch when a planned material switch has to happen first.
const BlockedNotice = ({ result, onBack, onOverride }: Props) => {
  const [reason, setReason] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const handleOverride = async () => {
    setIsSaving(true)
    try {
      await onOverride(reason.trim())
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {result.blocks.map((block) => (
        <div key={block.switchId} role="alert" className="flex items-start gap-4 rounded-lg border border-warning bg-warning/10 p-4 text-base-content">
          <TbAlertTriangle className="size-6 shrink-0 text-warning" />
          <div className="flex flex-col gap-2 text-base">
            <p className="font-semibold">
              {block.productName} must switch to {block.toItemName} before this batch can be made
            </p>
            <p>
              {block.reason === 'date'
                ? `The planned date for replacing ${block.fromItemName} has come.`
                : `This batch needs ${pounds(block.requiredQuantity)} of ${block.fromItemName}, and ${pounds(block.availableQuantity)} is free.`}{' '}
              A new MBPR version with {block.toItemName} at {block.concentration}% has to be activated first.
            </p>
            <p>
              {block.hasNotionTask
                ? `${block.ownerName} is responsible, and there is a Notion task for the switch.`
                : `${block.ownerName} is responsible. No Notion task could be created, so let them know.`}
            </p>
          </div>
        </div>
      ))}

      {result.canOverride && (
        <div className="flex flex-col gap-2">
          <label htmlFor="switchOverrideReason" className="font-medium">
            Admin override: why should this batch go ahead with the old material?
          </label>
          <textarea
            id="switchOverrideReason"
            className="textarea w-full"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}

      <div className="flex justify-end gap-3">
        <button type="button" className="btn" onClick={onBack} disabled={isSaving}>Back</button>
        {result.canOverride && (
          <button
            type="button"
            className="btn btn-warning"
            onClick={handleOverride}
            disabled={isSaving || reason.trim().length === 0}
          >
            Override and continue
          </button>
        )}
      </div>
    </div>
  )
}

export default BlockedNotice
