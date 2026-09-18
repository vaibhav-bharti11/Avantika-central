import type { MixRow } from '../data/seed'

export function BarRow({ row }: { row: MixRow }) {
  const [label, pct, color] = row
  return (
    <div className="bar-row">
      <span className="bl">{label}</span>
      <span className="bt">
        <span className={`bf ${color}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="bv">{pct}%</span>
    </div>
  )
}
