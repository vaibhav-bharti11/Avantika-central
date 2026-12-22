import { istToday, rangeFor } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { shortDate } from '../data/feeds'

const NAMES: Record<RangeChoice['preset'], string> = { today: 'Today', yesterday: 'Yesterday', '7d': '7 days', this_month: 'Month', custom: 'Custom' }

/** Words for a heading: "this month", "last 7 days" or "1 Dec to 7 Dec". */
export function rangeLabel(c: RangeChoice) {
  if (c.preset === 'today') return 'today'
  if (c.preset === 'yesterday') return 'yesterday'
  if (c.preset === '7d') return 'last 7 days'
  if (c.preset === 'this_month') return 'this month'
  const r = rangeFor(c)
  // A one-day range says the date once. The hub opens on the last day the till has rows for, and the
  // label has to say which day that is so nobody reads 22 December's figures as today's.
  return r.start === r.end ? shortDate(r.start) : `${shortDate(r.start)} to ${shortDate(r.end)}`
}

export function RangePicker({ value, onChange, options = ['today', 'yesterday', '7d', 'this_month', 'custom'] }: { value: RangeChoice; onChange: (v: RangeChoice) => void; options?: RangeChoice['preset'][] }) {
  const today = istToday()
  const r = rangeFor(value, today)
  const pick = (preset: RangeChoice['preset']) => onChange(preset === 'custom' ? { preset, from: r.start, to: r.end } : { preset })
  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
      <div className="ac-glass flex min-w-0 max-w-full shrink overflow-x-auto rounded-full p-1" role="group" aria-label="Date range">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={value.preset === o} onClick={() => pick(o)} className={`min-h-[40px] rounded-full px-4 text-xs font-semibold ${value.preset === o ? 'bg-[var(--ink)] text-[var(--bg)]' : 'text-[var(--ink-soft)]'}`}>
            {NAMES[o]}
          </button>
        ))}
      </div>
      {value.preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-soft)]">
          <input type="date" aria-label="From date" value={r.start} max={today} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value, to: r.end })} className="ac-glass min-h-[40px] rounded-xl px-3 text-[var(--ink)]" />
          to
          <input type="date" aria-label="To date" value={r.end} max={today} onChange={(e) => e.target.value && onChange({ ...value, from: r.start, to: e.target.value })} className="ac-glass min-h-[40px] rounded-xl px-3 text-[var(--ink)]" />
        </div>
      )}
    </div>
  )
}
