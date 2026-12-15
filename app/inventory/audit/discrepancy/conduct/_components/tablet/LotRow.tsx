import { dateFormatString } from "@/configs/data/dateFormatString"
import { toFracitonalDigits } from "@/utils/data/toFractionalDigits"
import { DateTime } from "luxon"
import { TbCheck } from "react-icons/tb"
import { DiscrepancyItem } from "../../_actions/getDiscrepancyItem"

type Lot = DiscrepancyItem['lots'][number]

interface LotRowProps {
  lot: Lot
  isCounted: boolean
  isScanned: boolean
  onMatch: () => void
  onChange: () => void
}

const getOrigin = (lot: Lot) => {
  const date = DateTime.fromJSDate(lot.createdAt).toFormat(dateFormatString)
  if (lot.lotOrigin?.purchaseOrder) return `PO #${lot.lotOrigin.purchaseOrder.referenceCode}, ${date}`
  if (lot.lotOrigin?.bpr) return `BPR #${lot.lotOrigin.bpr.referenceCode}, ${date}`
  return `Added ${date}`
}

const LotRow = ({ lot, isCounted, isScanned, onMatch, onChange }: LotRowProps) => {
  return (
    <li className={`flex flex-col gap-4 rounded-2xl border-2 bg-base-100 p-5 ${isScanned ? 'border-primary' : 'border-transparent'}`}>

      <div className="flex items-start justify-between gap-x-4">
        <div className="min-w-0">
          <p className="text-lg font-semibold wrap-anywhere">{lot.lotNumber}</p>
          <p className="text-base text-base-content/80">{getOrigin(lot)}</p>
          {isScanned && <p className="text-base font-medium text-primary">Scanned lot</p>}
        </div>
        <p className="shrink-0 text-right text-2xl font-semibold tabular-nums">
          {toFracitonalDigits.weight(lot.totalQuantityOnHand)} <span className="text-lg font-normal">{lot.uom.abbreviation}</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {isCounted ? (
          <p className="flex h-14 items-center justify-center gap-x-2 rounded-lg bg-success/20 text-lg font-medium">
            <TbCheck className="text-2xl" /> Counted
          </p>
        ) : (
          <button type="button" className="btn btn-success btn-soft h-14 text-lg text-base-content" onClick={onMatch}>Count matches</button>
        )}
        <button type="button" className="btn h-14 text-lg" onClick={onChange}>Change count</button>
      </div>
    </li>
  )
}

export default LotRow
