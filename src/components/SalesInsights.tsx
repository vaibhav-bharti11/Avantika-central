import { useState } from 'react'
import { incidentRows, outletKey, shortDate } from '../data/feeds'
import type { OutletFilter, Row } from '../data/feeds'
import { Card, Empty, LABEL, SERIF, Stat, Table } from './ui'
import { Dialog } from './Dialog'

export interface CollectedRow { label: string; got: number | null; target: number | null; pct: number; bills: number | null; /** True when the app answered and the sheet copy was not needed. */ fromApp?: boolean }

const n = (v: number | null) => (v === null ? '—' : v.toLocaleString('en-IN'))
const sum = (xs: (number | null)[]) => {
  const k = xs.filter((x): x is number => x !== null)
  return k.length ? k.reduce((a, b) => a + b, 0) : null
}

/** Customer info collected against the target set for each restaurant: a share of its bills. */
export function CollectedCard({ rows, when, empty }: { rows: CollectedRow[]; when: string; empty?: string }) {
  const got = sum(rows.map((r) => r.got))
  const target = sum(rows.map((r) => r.target))
  const met = got !== null && target !== null && target > 0 ? got >= target : null
  return (
    <Card title="Numbers collected" source="leads" sub={`Against the target, ${when}.`} empty={empty}>
      <div className="grid grid-cols-2 gap-3">
        <Stat v={n(got)} l="Achieved" />
        <Stat v={n(target)} l="Target" />
      </div>
      <div className="mt-3 h-2.5 rounded-full bg-[var(--ring-track)]">
        <div className="h-2.5 rounded-full" style={{ width: `${got !== null && target ? Math.min(100, (100 * got) / target) : 0}%`, background: met ? 'var(--sage)' : 'var(--crimson)' }} />
      </div>
      <p className={`mt-2 text-xs ${met === null ? 'text-[var(--ink-soft)]' : met ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'}`}>
        {met === null ? 'No bills to set a target from.' : met ? 'Target achieved.' : `Short by ${n(target! - got!)}.`}
      </p>
      {rows.length > 1 && (
        <div className="mt-3 space-y-1 text-xs text-[var(--ink-soft)]">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-3"><span>{r.label}</span><span className="shrink-0 text-[var(--ink)]">{n(r.got)} of {n(r.target)}</span></div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[10px] text-[var(--ink-faint)]">Target: {[...new Set(rows.map((r) => r.pct))].join(', ')}% of bills, set under Know Your Customer. Figures from the walk-in leads app{rows.some((r) => r.fromApp === false) ? '; the rest from the dashboard copy of the leads sheet' : ''}.</p>
    </Card>
  )
}

/** The number of incident reports filled in the dates. Tap it for the detail. */
export function IncidentsCard({ rows, outlets, scope, start, end, when, empty }: { rows: Row[]; outlets: { key: Exclude<OutletFilter, 'all'>; label: string }[]; scope: OutletFilter; start: string; end: string; when: string; empty?: string }) {
  const [open, setOpen] = useState(false)
  const list = incidentRows(rows, scope, start, end)
  const per = outlets.map((o) => ({ label: o.label, n: incidentRows(rows, o.key, start, end).length }))
  const label = (id: string) => outlets.find((o) => o.key === outletKey(id))?.label ?? id
  return (
    <>
      <Card title="Incidents" source="service" sub={`Incident reports filled, ${when}.`} empty={empty}>
        <button type="button" onClick={() => setOpen(true)} className="min-h-[40px] w-full rounded-2xl bg-[var(--bg-soft)] px-4 py-3 text-left transition hover:bg-[var(--line)]" aria-label="Open the incident detail">
          <p className={`${SERIF} text-4xl font-bold tabular-nums text-[var(--ink)]`}>{list.length.toLocaleString('en-IN')}</p>
          <p className={LABEL}>Incidents reported</p>
          <p className="mt-1 text-xs text-[var(--ink-soft)] underline">Tap for the detail</p>
        </button>
      </Card>
      {open && (
        <Dialog title="Incidents" sub={`${shortDate(start)} to ${shortDate(end)}`} onClose={() => setOpen(false)}>
          <div className="space-y-5">
            <div>
              <p className={LABEL}>By restaurant</p>
              <div className="mt-2"><Table head={['Restaurant', 'Incidents']} rows={per.map((p) => [p.label, p.n])} /></div>
            </div>
            <div>
              <p className={LABEL}>Day by day</p>
              <div className="mt-2">
                {list.length
                  ? <Table head={['Date', 'Restaurant', 'Detail']} rows={list.map((r) => [shortDate(r.date), label(r.outlet_id), (r.details ?? '').trim() || '—'])} />
                  : <Empty>No incident was reported in these dates.</Empty>}
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </>
  )
}
