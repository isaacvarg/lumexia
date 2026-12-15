'use client'

import Card from "@/components/Card"
import SectionTitle from "@/components/Text/SectionTitle"
import Uploader from "@/components/Uploader/Uploader"
import useToast from "@/hooks/useToast"
import { appActions } from "@/actions/app"
import { CompanyImageKey } from "@/actions/app/images/companyImageKeys"
import { useRouter } from "next/navigation"

type Props = {
  imageKey: CompanyImageKey
  title: string
  description: string
  url: string | null
  emptyText?: string
  // when set, an uploaded image can be cleared with a button of this label
  removeLabel?: string
}

const CompanyImageCard = ({ imageKey, title, description, url, emptyText = 'No image uploaded', removeLabel }: Props) => {

  const router = useRouter()
  const { toast } = useToast()

  const save = async (fileId: string) => {
    try {
      await appActions.images.updateCompany(imageKey, fileId)
      toast(fileId ? 'Image saved' : 'Image removed', '', 'success')
      router.refresh()
    } catch (err) {
      toast('Failed to save image', String(err), 'error')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionTitle size="normal">{title}</SectionTitle>

      <Card.Root>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-base-content/70">{description}</p>

          <div className="flex items-center justify-center rounded-lg border border-base-300 bg-base-200 p-4 min-h-32">
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={title} className="max-h-40 max-w-full object-contain" />
            ) : (
              <p className="text-sm text-base-content/50">{emptyText}</p>
            )}
          </div>

          <Uploader pathPrefix="company/images" onComplete={(data) => save(data.fileId)} />

          {removeLabel && url && (
            <button type="button" className="btn btn-sm btn-outline" onClick={() => save('')}>
              {removeLabel}
            </button>
          )}
        </div>
      </Card.Root>
    </div>
  )
}

export default CompanyImageCard
