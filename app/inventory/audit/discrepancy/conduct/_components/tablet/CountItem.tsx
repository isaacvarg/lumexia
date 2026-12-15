'use client'

import { dateFormatString } from "@/configs/data/dateFormatString"
import { discrepancyAuditItemStatuses } from "@/configs/staticRecords/discrepancyAuditItemStatuses"
import { isSameCount } from "@/lib/discrepancyAudit/countEntry"
import { useDiscrepancyActions, useDiscrepancySelection } from "@/store/discrepancySlice"
import useToast from "@/hooks/useToast"
import { toFracitonalDigits } from "@/utils/data/toFractionalDigits"
import { DateTime } from "luxon"
import { useState } from "react"
import { TbChevronDown, TbNote, TbPlus } from "react-icons/tb"
import Sheet from "../../../_components/tablet/Sheet"
import { DiscrepancyItem } from "../../_actions/getDiscrepancyItem"
import NotesPanel from "../NotesPanel"
import CountSheet from "./CountSheet"
import LotRow from "./LotRow"

type Lot = DiscrepancyItem['lots'][number]
type OpenSheet = { name: 'count', lot: Lot } | { name: 'found' | 'depleteAll' | 'notes' } | null

interface CountItemProps {
  item: DiscrepancyItem
  onComplete: () => void
}

const LastAudit = ({ label, date, by }: { label: string, date?: Date, by?: string | null }) => (
  <div>
    <dt className="text-base text-base-content/80">{label}</dt>
    <dd className="text-lg font-medium">{date ? `${DateTime.fromJSDate(date).toFormat(dateFormatString)} by ${by}` : 'None on record'}</dd>
  </div>
)

const CountItem = ({ item, onComplete }: CountItemProps) => {

  const { toast } = useToast()
  const { itemLots, notes, scannedLotId, countedLotIds, isAdjustmentLoading, isCompleting } = useDiscrepancySelection()
  const { adjustLotQuantity, markLotCounted, zeroNegativeLots, addFoundLot } = useDiscrepancyActions()
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null)
  const closeSheet = () => setOpenSheet(null)

  const isCounted = (lot: Lot) => countedLotIds.includes(lot.id)

  // A lot emptied or scanned during this count stays in the main list, so it doesn't vanish mid-task.
  const isListed = (lot: Lot) => lot.totalQuantityOnHand > 0 || isCounted(lot) || lot.id === scannedLotId
  const lots = itemLots.filter(isListed).sort((a, b) => Number(b.id === scannedLotId) - Number(a.id === scannedLotId))
  const depletedLots = itemLots.filter((lot) => !isListed(lot))
  const onHandLots = itemLots.filter((lot) => lot.totalQuantityOnHand > 0)
  const hasNegativeLots = itemLots.some((lot) => lot.totalQuantityOnHand < 0)

  const uom = itemLots[0]?.uom.abbreviation ?? 'lb'
  const total = itemLots.reduce((sum, lot) => sum + lot.totalQuantityOnHand, 0)
  const uncountedCount = lots.filter((lot) => !isCounted(lot)).length
  const isAudited = item.statusId === discrepancyAuditItemStatuses.audited

  const saveCount = async (lot: Lot, count: number) => {
    if (isSameCount(count, lot.totalQuantityOnHand)) {
      markLotCounted(lot.id)
      return true
    }
    return adjustLotQuantity(lot.id, count, lot.totalQuantityOnHand)
  }

  const depleteAll = async () => {
    for (const lot of onHandLots) {
      const isSaved = await adjustLotQuantity(lot.id, 0, lot.totalQuantityOnHand)
      if (!isSaved) {
        toast('Not every lot was depleted', 'Check the quantities below before trying again.', 'error')
        break
      }
    }
    closeSheet()
  }

  const handleZeroNegatives = async () => {
    const isSaved = await zeroNegativeLots()
    if (!isSaved) toast('Negative lots not cleared', 'Check the quantities before trying again.', 'error')
  }

  return (
    <>
      <div className="grow overflow-y-auto">
        <div className="mx-auto grid max-w-6xl gap-6 p-5 landscape:md:grid-cols-[minmax(0,1fr)_18rem]">

          <div className="flex min-w-0 flex-col gap-y-5">
            <div>
              <h1 className="font-poppins text-3xl font-semibold wrap-anywhere">{item.item.name}</h1>
              <p className="text-lg text-base-content/80">{item.item.referenceCode}</p>
              {isAudited && <p className="mt-2 text-lg font-medium">Already audited. You can still correct a count and complete it again.</p>}
            </div>

            {lots.length === 0 && (
              <p className="rounded-2xl bg-base-100 p-6 text-lg">
                Nothing on record for this item. If there is stock on the shelf, add it as a found lot. If not, complete the item.
              </p>
            )}

            <ul className="flex flex-col gap-y-4">
              {lots.map((lot) => (
                <LotRow
                  key={lot.id}
                  lot={lot}
                  isCounted={isCounted(lot)}
                  isScanned={lot.id === scannedLotId}
                  onMatch={() => markLotCounted(lot.id)}
                  onChange={() => setOpenSheet({ name: 'count', lot })}
                />
              ))}
            </ul>

            {depletedLots.length > 0 && (
              <details className="group rounded-2xl bg-base-100">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between px-5 text-lg font-medium">
                  Depleted lots ({depletedLots.length})
                  <TbChevronDown className="text-2xl group-open:rotate-180" />
                </summary>
                <ul className="flex flex-col px-5 pb-3">
                  {depletedLots.map((lot) => (
                    <li key={lot.id} className="flex items-center justify-between gap-x-4 border-t border-base-300 py-3">
                      <div className="min-w-0">
                        <p className="text-lg font-medium wrap-anywhere">{lot.lotNumber}</p>
                        <p className="text-base tabular-nums">{toFracitonalDigits.weight(lot.totalQuantityOnHand)} {lot.uom.abbreviation}</p>
                      </div>
                      <button type="button" className="btn h-12 text-base" onClick={() => setOpenSheet({ name: 'count', lot })}>Change count</button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>

          <aside className="flex flex-col gap-y-3">
            {hasNegativeLots && (
              <button type="button" className="btn btn-warning h-14 text-lg" disabled={isAdjustmentLoading} onClick={handleZeroNegatives}>
                Set negative lots to 0
              </button>
            )}
            <button type="button" className="btn h-14 justify-start text-lg" onClick={() => setOpenSheet({ name: 'found' })}>
              <TbPlus className="text-2xl" /> Add a found lot
            </button>
            <button type="button" className="btn h-14 justify-start text-lg" onClick={() => setOpenSheet({ name: 'notes' })}>
              <TbNote className="text-2xl" /> Notes ({notes.length})
            </button>
            {onHandLots.length > 0 && (
              <button type="button" className="btn btn-error btn-outline h-14 text-lg" onClick={() => setOpenSheet({ name: 'depleteAll' })}>
                Deplete all lots
              </button>
            )}
            <dl className="mt-2 flex flex-col gap-y-3">
              <LastAudit label="Last inventory audit" date={item.lastInventoryAudit?.createdAt} by={item.lastInventoryAudit?.user.name} />
              <LastAudit label="Last discrepancy adjustment" date={item.lastDiscrepancyAudit?.createdAt} by={item.lastDiscrepancyAudit?.transaction.user.name} />
            </dl>
          </aside>
        </div>
      </div>

      <footer className="shrink-0 border-t border-base-300 bg-base-100">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-x-5 px-5 py-3">
          <div>
            <p className="text-2xl font-semibold tabular-nums">{toFracitonalDigits.weight(total)} {uom}</p>
            <p className="text-base text-base-content/80">
              {uncountedCount > 0 ? `${uncountedCount} of ${lots.length} lots not counted yet` : 'All lots counted'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-success h-16 min-w-56 text-xl"
            disabled={isCompleting || isAdjustmentLoading}
            onClick={onComplete}
          >
            {isCompleting ? 'Completing…' : 'Complete item'}
          </button>
        </div>
      </footer>

      {openSheet?.name === 'count' && (
        <CountSheet
          title={openSheet.lot.lotNumber}
          uom={openSheet.lot.uom.abbreviation}
          recorded={openSheet.lot.totalQuantityOnHand}
          saveLabel="Save count"
          onSave={(count) => saveCount(openSheet.lot, count)}
          onClose={closeSheet}
        />
      )}

      {openSheet?.name === 'found' && (
        <CountSheet
          title={`Found lot of ${item.item.name}`}
          uom={uom}
          saveLabel="Create lot"
          onSave={addFoundLot}
          onClose={closeSheet}
        />
      )}

      {openSheet?.name === 'depleteAll' && (
        <Sheet
          title={`Deplete ${onHandLots.length === 1 ? 'the only lot' : `all ${onHandLots.length} lots`}?`}
          description={`This sets every lot of ${item.item.name} to 0. Do it only if none of it is on the shelf.`}
          onClose={closeSheet}
        >
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="btn h-16 text-lg" onClick={closeSheet}>Cancel</button>
            <button type="button" className="btn btn-error h-16 text-lg" disabled={isAdjustmentLoading} onClick={depleteAll}>Deplete</button>
          </div>
        </Sheet>
      )}

      {openSheet?.name === 'notes' && (
        <Sheet title="Notes" size="wide" onClose={closeSheet}>
          <NotesPanel />
        </Sheet>
      )}
    </>
  )
}

export default CountItem
