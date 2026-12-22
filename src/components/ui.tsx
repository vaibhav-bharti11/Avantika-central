import type { ReactNode } from 'react'
import { SOURCES } from '../data/sources'
import type { SourceKey } from '../data/sources'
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
/**
 * A section with no source yet. There is no demo data behind it and no way to reveal any: the owner
 * asked for real figures or a lock, so the lock is the whole thing - a pill over a frosted block.
 */
/**
 * The three states a block can be in, kept apart on purpose because he reads them differently:
 *
 *   NoData     no source exists for this at all, so there is nothing to show. Says "No data".
 *   FeedDown   a source exists but is not connected or not answering, and names what is missing.
 *   empty      the source answered and had nothing to show, which is a true zero or an empty list.
 *
 * A block never uses NoData to stand in for a source that exists.
 */
export function NoData({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-[72px] flex-col items-start justify-center gap-2 rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-soft)]">No data</span>
      {children && <div className="max-w-md text-xs text-[var(--ink-soft)]">{children}</div>}
    </div>
  )
}

/**
 * The four states a block can be in, kept apart because they say different things:
 *
 *   unsourced (or empty === 'locked')  no source exists for this at all -> No data, with its pill
 *   gap                                a source exists but is not connected or not answering -> FeedDown
 *   empty                              the source answered and had nothing -> the caller's own sentence
 *   children                           the figures
 *
 * The caller's sentence is never replaced by a pill, and a pill is never drawn over live children.
 */
export function Card({ title, sub, empty, gap, gapLabel, unsourced, children, right, source }: { title: string; sub: string; empty?: string; gap?: string; gapLabel?: string; unsourced?: boolean; children?: ReactNode; right?: ReactNode; source?: SourceKey }) {
  const from = source ? SOURCES[source] : null
  return (
    <section className={`${CARD} min-w-0`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>{title}</h3>
          <p className="text-xs text-[var(--ink-soft)]">{sub}</p>
          {from && (
            <a href={from.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)] underline-offset-2 hover:underline">
              From {from.name} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
        {right}
      </div>
      {/* Three states, kept apart: no source says No data, a source that is not connected says what
          is missing, and a source that answered with nothing shows its own true zero. None of them
          asks the reader for a tab. */}
      <div className="mt-4">
        {gap ? (
          <FeedDown label={gapLabel}>{gap}</FeedDown>
        ) : unsourced || empty === 'locked' ? (
          <NoData />
        ) : empty ? (
          <Empty>{empty}</Empty>
        ) : (
          children
        )}
      </div>
    </section>
  )
}

/**
 * Whether a feed is still loading. Nothing here ever asks the reader for a tab or reports missing
 * plumbing: a block either shows its figures, says No data, or names the source that is missing.
 */
export function feedGap(feed: { state: FeedState; rows: unknown[] }): string | undefined {
  return feed.state === 'loading' ? 'Loading…' : undefined
}

/**
 * A source that is configured but not answering. Deliberately not No data: a broken feed must not
 * read as work that does not exist.
 */
export function FeedDown({ children, label = 'Source not answering' }: { children?: ReactNode; label?: string }) {
  return (
    <div className="relative min-h-[120px]">
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[var(--bg-soft)] p-4 text-center">
        <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--crimson)]">{label}</span>
        <p className="max-w-sm text-xs text-[var(--ink-soft)]">{children}</p>
      </div>
    </div>
  )
}

/** The sentence a block shows when its feed errored, as opposed to a source that does not exist. */
export function feedDown(feed: { state: FeedState }): string | undefined {
  return feed.state === 'error' ? 'The source is not answering right now, so this block is blank rather than a zero.' : undefined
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
