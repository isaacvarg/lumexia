import { CompanyImageKey } from "@/actions/app/images/companyImageKeys"
import { CompanyImageUrls } from "@/actions/app/images/getCompanyImageUrls"
import CompanyImageCard from "./CompanyImageCard"

type ImageSlot = {
  key: CompanyImageKey
  title: string
  description: string
}

const imageSlots: ImageSlot[] = [
  {
    key: 'logo',
    title: 'Company Logo',
    description: 'Shown on Purchase Orders, and on Certificates of Analysis unless a COA logo is set.',
  },
  {
    key: 'microFormTemplate',
    title: 'Micro Submission Form Template',
    description: 'Full-page background used when generating the Micro Submission Form.',
  },
  {
    key: 'signature',
    title: 'Signature',
    description: 'Stamped onto the Micro Submission Form when a signature is included.',
  },
]

const CompanyImagesForm = ({ images }: { images: CompanyImageUrls }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {imageSlots.map(slot => (
        <CompanyImageCard
          key={slot.key}
          imageKey={slot.key}
          title={slot.title}
          description={slot.description}
          url={images[slot.key]}
        />
      ))}
    </div>
  )
}

export default CompanyImagesForm
