const ProgressBar = ({ done, total }: { done: number, total: number }) => (
  <div className="flex flex-col gap-y-2">
    <p className="text-lg font-medium tabular-nums">{done} of {total} items audited</p>
    <progress className="progress progress-success h-3 w-full" value={done} max={total || 1} aria-label="Items audited" />
  </div>
)

export default ProgressBar
