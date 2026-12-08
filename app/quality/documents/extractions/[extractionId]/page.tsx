import { notFound, redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { getExtractionReviewView } from "@/actions/documentExtractions"
import { getExtractionReviewQueue } from "@/lib/documentExtractions/queries"
import ReviewScreen from "./_components/ReviewScreen"

export const dynamic = "force-dynamic"

// One document's extraction, checked part by part next to the file.
const ExtractionReviewScreenPage = async ({ params }: { params: { extractionId: string } }) => {
  const [review, queue] = await Promise.all([getExtractionReviewView(params.extractionId), getExtractionReviewQueue(prisma)])
  if (!review.found) {
    if ("replacedBy" in review && review.replacedBy) redirect(`/quality/documents/extractions/${review.replacedBy}`)
    notFound()
  }

  // the next document waiting for a check, in queue order, so a reviewer can keep going
  const ids = queue.toCheck.map((r) => r.id)
  const at = ids.indexOf(params.extractionId)
  const nextId = (at >= 0 ? ids[at + 1] : undefined) ?? ids.find((id) => id !== params.extractionId) ?? null

  return <ReviewScreen initial={review} nextId={nextId} waiting={ids.filter((id) => id !== params.extractionId).length} />
}

export default ExtractionReviewScreenPage
