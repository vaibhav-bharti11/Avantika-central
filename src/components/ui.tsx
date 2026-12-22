import { useState } from 'react'
import type { ReactNode } from 'react'
import { OUTLET_LIST } from '../data/feeds'
import type { OutletFilter } from '../data/feeds'
import type { FeedState } from '../hooks/useFeeds'

export const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-soft)]'
export const LABEL = 'text-[10px] uppercase tracking-[0.16em] text-[var(--ink-faint)]'
export const SERIF = "font-['Cormorant_Garamond']"

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">{children}</p>
}

/**
 * The phase 2 lock, reused verbatim from the Founder Desk blocks: content sits frosted behind the
 * "Phase 2 Feature" tag until asked for, and is labelled as demo data once shown. A block with no real
 * source renders this instead of a sentence asking for a tab.
 */
export function Phase2Lock({ children }: { children?: ReactNode }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative min-h-[150px]">
      <div aria-hidden={!shown} {...(shown ? {} : { inert: '' })} className={shown ? '' : 'select-none opacity-60'}>{children}</div>
      {shown ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--sky-soft)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--sky-ink)]">Demo data · not your figures</span>
          <button type="button" onClick={() => setShown(false)} className="min-h-[40px] px-2 text-xs text-[var(--ink-soft)] underline">Hide</button>
        </div>
      ) : (
        <div className="ac-veil absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl p-4 text-center">
          <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ink)]">Phase 2 Feature</span>
          <button type="button" onClick={() => setShown(true)} className="ac-demo-cta min-h-[44px] rounded-full px-5 text-sm font-semibold">Click to View DEMO DATA</button>
        </div>
      )}
    </div>
  )
}

export function Card({ title, sub, empty, children, right }: { title: string; sub: string; empty?: string; children?: ReactNode; right?: ReactNode }) {
  return (
    <section className={`${CARD} min-w-0`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>{title}</h3>
          <p className="text-xs text-[var(--ink-soft)]">{sub}</p>
        </div>
        {right}
      </div>
      {/* A block with no source is locked, never described: real data where a source exists, the phase 2
          lock where it does not, and nothing in between. */}
      <div className="mt-4">{empty ? <Phase2Lock>{children}</Phase2Lock> : children}</div>
    </section>
  )
}

/** One sentence for a feed with nothing to show, naming exactly what to send. */
export function feedGap(feed: { state: FeedState; rows: unknown[] }, send: string): string | undefined {
  if (feed.state === 'loading') return 'Loading from the sheet…'
  if (feed.state === 'ok' && feed.rows.length) return undefined
  if (feed.state === 'error') return 'This feed could not be read just now; it will retry at the next refresh.'
  if (feed.state === 'not_configured') return `Not connected: send ${send}, in a private workbook shared only with the dashboard's service account.`
  return `No data yet: send ${send}.`
}

export function Stat({ v, l, note }: { v: string; l: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className={`${SERIF} text-[25px] font-semibold tabular-nums leading-tight text-[var(--ink)]`}>{v}</div>
      <div className={`mt-1 ${LABEL}`}>{l}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

export const Stats = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>

const NUMERIC = /^(—|[₹\s]*-?[\d,.]+%?)$/

/** Number columns are right-aligned with tabular figures; a column holding any text stays left. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  const right = head.map((_, i) => i > 0 && rows.every((r) => typeof r[i] !== 'string' || NUMERIC.test(r[i] as string)))
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr>{head.map((h, i) => <th key={h} className={`whitespace-nowrap px-2 py-2 font-semibold ${LABEL} ${right[i] ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[var(--line)]">
              {r.map((c, j) => <td key={j} className={`px-2 py-2 ${right[j] ? 'text-right tabular-nums' : 'text-left'} ${j ? 'text-[var(--ink)]' : 'text-[var(--ink-soft)]'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Chips({ value, onChange }: { value: OutletFilter; onChange: (v: OutletFilter) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Outlet filter">
      {[{ key: 'all' as const, label: 'All outlets' }, ...OUTLET_LIST].map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-[40px] rounded-full border px-4 text-xs font-medium ${value === o.key ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export interface Series { label: string; color: string; values: (number | null)[] }

/** Thin SVG lines. Gaps in the data stay gaps. */
export function Lines({ dates, series, max, limit }: { dates: string[]; series: Series[]; max?: number; limit?: { value: number; label: string } }) {
  const top = max ?? Math.max(1, ...series.flatMap((s) => s.values.map((v) => v ?? 0)))
  const x = (i: number) => (100 * i) / Math.max(1, dates.length - 1)
  const y = (v: number) => 42 - (40 * v) / top
  return (
    <div>
      <svg viewBox="0 0 100 44" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={`Trend: ${series.map((s) => s.label).join(', ')}`}>
        {limit && <line x1="0" x2="100" y1={y(limit.value)} y2={y(limit.value)} stroke="var(--crimson)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
        {series.map((s) =>
          s.values.map((v, i) => {
            if (v === null) return null
            const prev = i > 0 ? s.values[i - 1] : null
            return prev === null
              ? <line key={`${s.label}${i}`} x1={x(i)} x2={x(i)} y1={y(v) - 0.8} y2={y(v) + 0.8} stroke={s.color} strokeWidth="3" vectorEffect="non-scaling-stroke" />
              : <line key={`${s.label}${i}`} x1={x(i - 1)} x2={x(i)} y1={y(prev)} y2={y(v)} stroke={s.color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          }),
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-[var(--ink-faint)]"><span>{dates[0]}</span><span>{dates[dates.length - 1]}</span></div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[var(--ink-soft)]">
        {series.map((s) => <span key={s.label} className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>)}
        {limit && <span className="text-[var(--crimson)]">- - {limit.label}</span>}
      </div>
    </div>
  )
}
