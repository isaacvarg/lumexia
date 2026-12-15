'use client'

import * as Dialog from "@radix-ui/react-dialog"
import { useRef } from "react"
import { TbX } from "react-icons/tb"

interface SheetProps {
  title: string
  description?: string
  onClose: () => void
  children: React.ReactNode
  size?: 'default' | 'wide'
}

const Sheet = ({ title, description, onClose, children, size = 'default' }: SheetProps) => {

  const contentRef = useRef<HTMLDivElement>(null)

  return (
    <Dialog.Root open onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral/60" />
        <Dialog.Content
          ref={contentRef}
          tabIndex={-1}
          // Focus the sheet, not its first button, so a scanner's Enter can't press it.
          onOpenAutoFocus={(event) => { event.preventDefault(); contentRef.current?.focus() }}
          {...(!description && { 'aria-describedby': undefined })}
          className={`fixed left-1/2 top-1/2 z-50 flex max-h-[96dvh] w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-y-5 overflow-y-auto rounded-2xl bg-base-100 p-6 text-base-content shadow-xl focus:outline-none ${size === 'wide' ? 'max-w-3xl' : 'max-w-md'}`}
        >
          <div className="flex items-start justify-between gap-x-4">
            <div className="flex min-w-0 flex-col gap-y-1">
              <Dialog.Title className="font-poppins text-xl font-semibold wrap-anywhere">{title}</Dialog.Title>
              {description && <Dialog.Description className="text-base text-base-content/80">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="btn btn-ghost btn-square size-12 shrink-0" aria-label="Close">
              <TbX className="text-2xl" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default Sheet
