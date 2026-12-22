import { useEffect, useMemo, useState } from 'react'
import type { CompanyId, DateRangePreset } from '../data/types'
import type { DateRange } from '../data/sheet'
import { HEARTBEAT_ROW, channelSplit, tenderSplit, SOURCE_TABS, captureLabel, fetchTab, formatINR, outletFor, summarize } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { useSheet } from '../context/SheetContext'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

/** One line: when the finance sheet was last captured, and whether that is late. */
export function SheetBanner() {
  const s = useSheet()
  // The heartbeat row, not a per-module capture time: it moves on every hourly cycle.
  const stamp = (s.refreshStatus.find((r) => r.module === HEARTBEAT_ROW) ?? s.refreshStatus.find((r) => r.module === 'Finance/GST/channel/tender'))?.last_successful_capture_local
  const m = stamp?.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/)
  const when = m ? `${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`))}, ${m[4]}` : stamp
  const late = !s.error && captureLabel(s.refreshStatus) === 'Source snapshot overdue'
  return (
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-x-3 pt-2 text-xs text-[var(--ink-soft)] sm:px-6 lg:px-8" aria-live="polite">
      {s.error && <span role="alert" className="text-[var(--crimson)]">Sheet not reachable{s.fetchedAt ? ', showing the last figures' : ''}</span>}
      <span>
        {s.loading ? 'Loading…' : `Last updated ${when || 'time not reported'}`}
        {late && <b className="font-semibold text-[var(--crimson)]"> · overdue</b>}
      </span>
      <button type="button" onClick={s.refresh} disabled={s.refreshing} aria-label="Refresh now" title="Refresh now" className="h-10 w-10 rounded-full border border-[var(--line)] bg-[var(--surface)] text-base disabled:opacity-50">
        <span className={`inline-block ${s.refreshing ? 'motion-safe:animate-spin' : ''}`}>↻</span>
      </button>
    </div>
  )
}

function SplitCard({ title, note, rows, total }: { title: string; note: string; rows: { label: string; amount: number; orders?: number }[]; total: number | null }) {
  const sum = rows.reduce((t, r) => t + r.amount, 0)
  return (
    <div className={CARD}>
      <h4 className="text-sm font-semibold">{title}</h4>
      <p className="mt-1 text-xs text-[var(--ink-soft)]">{note}</p>
      <div className="mt-3 space-y-2.5">
        {rows.length === 0 && <p className="text-xs">No records for this period.</p>}
        {rows.map((r) => (
          <div key={r.label} className="text-xs">
            <div className="flex justify-between gap-3">
              <span>{r.label}{r.orders ? <span className="text-[var(--ink-faint)]"> · {r.orders.toLocaleString('en-IN')} orders</span> : null}</span>
              <span className="shrink-0">{formatINR(r.amount)} · {sum > 0 ? ((r.amount / sum) * 100).toFixed(1) : '0.0'}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
              <div className="h-full rounded-full bg-[var(--gold)]" style={{ width: `${sum > 0 ? (r.amount / sum) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      {rows.length > 0 && <p className="mt-3 text-[11px] text-[var(--ink-faint)]">Listed total {formatINR(sum)}{total !== null ? ` · Total Sales ${formatINR(total)}` : ''}</p>}
    </div>
  )
}

function Bars({ data }: { data: { label: string; sub: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="mt-4 flex h-[220px] items-end gap-0.5 sm:gap-1.5">
      {data.map((d, i) => (
        <div key={d.sub} className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          {hover === i && (
            <div className="pointer-events-none absolute -top-8 z-30 whitespace-nowrap rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[10px] shadow">
              <span className="font-semibold text-[var(--ink)]">{formatINR(d.value)}</span> <span className="text-[var(--ink-faint)]">({d.sub})</span>
            </div>
          )}
          <div className="w-full max-w-[48px] rounded-t bg-[var(--gold)] opacity-85" style={{ height: `${(d.value / max) * 100}%` }} />
          <div className="mt-2 max-w-[40px] truncate text-center text-[9px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{d.label}</div>
        </div>
      ))}
    </div>
  )
}

export function FinancePanel({ companyId, outletId, preset = 'this_month', compact = false }: { companyId?: CompanyId; outletId?: string; preset?: DateRangePreset | DateRange; compact?: boolean }) {
  const s = useSheet()
  const outlet = outletId ?? (companyId ? outletFor(companyId) : undefined)
  const unmapped = !!companyId && !outlet
  const days = unmapped ? [] : s.days
  const cur = useMemo(() => summarize(days, outlet, preset), [days, outlet, preset])
  const today = useMemo(() => summarize(days, outlet, 'today'), [days, outlet])
  const yest = useMemo(() => summarize(days, outlet, 'yesterday'), [days, outlet])
  const mtd = useMemo(() => summarize(days, outlet, 'this_month'), [days, outlet])
  const name = (id: string) => s.outlets.find((o) => o.outlet_id === id)?.outlet_name || id
  const byDate = new Map<string, number>()
  for (const r of cur.rows) byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.totalSales)
  const int = (v: number | null) => v?.toLocaleString('en-IN') ?? '—'
  const tiles: [string, string][] = compact
    ? [
        ['Net sales today · before tax', formatINR(today.netSales)],
        ['Net sales MTD · before tax', formatINR(mtd.netSales)],
        ['Orders today · observed', int(today.orders)],
        ['Total sales today · incl. tax', formatINR(today.totalSales)],
      ]
    : [
        // Section 1: net leads. The tax-inclusive figure stays visible because the financials stay
        // visible, but it is never the number the screen opens with.
        ['Net sales · before tax', formatINR(cur.netSales)],
        ['Total sales · incl. tax', formatINR(cur.totalSales)],
        ['Success orders · observed', int(cur.orders)],
        ['Net average order value', formatINR(cur.avgOrderValue)],
        ['Tax recorded', formatINR(cur.tax)],
        ['Discounts recorded', formatINR(cur.discount)],
        ['Total sales today', formatINR(today.totalSales)],
        ['Total sales yesterday', formatINR(yest.totalSales)],
      ]
  return (
    <section className="space-y-4">
      {!compact && (
        <div className="text-xs text-[var(--ink-soft)]">
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-semibold text-[var(--ink)]">Finance &amp; orders</h3>
          <p className="mt-1">{cur.start} to {cur.end} · Total Sales includes tax and charges, matching Petpooja · INR</p>
        </div>
      )}
      {unmapped && <p className={`${CARD} text-sm`}>No verified finance outlet is linked to Embassy Catering. Its sales remain unavailable.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className={CARD}>
            <div className="text-[10px] uppercase tracking-[0.12em] text-[var(--ink-soft)]">{label}</div>
            <div className="mt-2 font-['Cormorant_Garamond'] text-2xl font-semibold text-[var(--ink)] sm:text-3xl">{value}</div>
          </div>
        ))}
      </div>
      {!compact && cur.totalSales !== null && (
        <p className="text-xs text-[var(--ink-soft)]">
          Total Sales {formatINR(cur.totalSales)} = Net sales {formatINR(cur.netSales)} + tax {formatINR(cur.tax)} + other charges / rounding (net) {formatINR(cur.chargesAndRounding)}. Discounts are already deducted from net sales.
        </p>
      )}
      {compact && today.partialDays > 0 && <p className="text-xs text-[var(--ink-soft)]">Today is partial.</p>}
      {!compact && (
        <>
          <p className="text-xs text-[var(--ink-soft)]">
            {cur.observedDays}/{cur.expectedDays} dates observed · {cur.partialDays} partial outlet/day records ·{' '}
            {cur.complete ? 'Every date in this range is present for the observed outlets.' : 'Incomplete coverage: totals include observed records only.'}{' '}
            {cur.growthPct === null ? 'Growth comparison unavailable for missing, partial or non-comparable periods.' : `Net revenue ${cur.growthPct.toFixed(1)}% vs the previous complete period.`}
          </p>
          {!companyId && (
            <div className={CARD}>
              <h4 className="mb-3 text-sm font-semibold">Source outlets · observed Total Sales</h4>
              <div className="space-y-3">
                {s.outlets.map((o) => {
                  const x = summarize(s.days, o.outlet_id, preset)
                  return (
                    <div key={o.outlet_id} className="flex justify-between gap-4 text-xs">
                      <span>{o.outlet_name} <span className="text-[var(--ink-faint)]">({o.outlet_id})</span></span>
                      <span className="shrink-0">{formatINR(x.totalSales)} · {x.observedDays}/{x.expectedDays} dates</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {!unmapped && (
            <div className="grid gap-3 lg:grid-cols-2">
              <SplitCard
                title="Sales by channel"
                note="Dine In, Zomato, Swiggy, Pick Up for the selected period. Observed records only."
                rows={channelSplit(s.channels, outlet, cur.start, cur.end)}
                total={cur.totalSales}
              />
              <SplitCard
                title="Sales by payment mode"
                note="As reported by Petpooja tender labels. Custom Other labels are grouped. May not add up to Total Sales; source reconciliation gaps are noted in the capture details."
                rows={tenderSplit(s.tenders, outlet, cur.start, cur.end)}
                total={cur.totalSales}
              />
            </div>
          )}
          <div className={CARD}>
            <h4 className="text-sm font-semibold">Total Sales by observed business date</h4>
            <p className="mt-1 text-xs text-[var(--ink-soft)]">Latest 14 observed dates in the selected period. Missing dates are omitted; values may be partial.</p>
            <Bars data={Array.from(byDate).slice(-14).map(([d, v]) => ({ label: d.slice(5), sub: d, value: v }))} />
          </div>
          <div className={`${CARD} overflow-x-auto`}>
            <h4 className="mb-3 text-sm font-semibold">Daily sales · observed records</h4>
            <p className="mb-3 text-xs text-[var(--ink-soft)]">Business-day dates from Growth. Missing dates are omitted, not filled with zero. Partial dates can change.</p>
            <table className="w-full whitespace-nowrap text-left text-xs">
              <thead>
                <tr>{['Date', 'Outlet', 'Orders', 'Net sales', 'Tax', 'Total Sales', 'Status'].map((h) => <th key={h} className="border-b border-[var(--line)] px-3 py-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {[...cur.rows].reverse().map((r) => (
                  <tr key={`${r.outletId}/${r.date}`}>
                    <td className="px-3 py-2">{r.date}</td>
                    <td className="px-3 py-2">{name(r.outletId)}</td>
                    <td className="px-3 py-2">{r.orders}</td>
                    <td className="px-3 py-2">{formatINR(r.netSales)}</td>
                    <td className="px-3 py-2">{formatINR(r.tax)}</td>
                    <td className="px-3 py-2">{formatINR(r.totalSales)}</td>
                    <td className="px-3 py-2">{r.partial ? 'Partial' : 'Observed'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!cur.rows.length && <p className="py-5 text-sm">{s.loading ? 'Loading finance records…' : 'No source records for this outlet and date range.'}</p>}
          </div>
          <SourceTables outletId={outlet} unmapped={unmapped} start={cur.start} end={cur.end} />
        </>
      )}
    </section>
  )
}

function SourceTables({ outletId, unmapped, start, end }: { outletId?: string; unmapped: boolean; start: string; end: string }) {
  const { fetchedAt } = useSheet()
  const [tab, setTab] = useState('FinanceCoverage')
  const [rows, setRows] = useState<SheetRow[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [q, setQ] = useState('')
  useEffect(() => {
    let live = true
    setLoading(true)
    setErr(null)
    setRows([])
    if (unmapped) {
      setLoading(false)
      return
    }
    fetchTab(tab)
      .then((r) => live && setRows(r))
      .catch((e) => live && setErr(e instanceof Error ? e.message : 'Source table unavailable'))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [tab, fetchedAt, unmapped])
  const shown = useMemo(
    () =>
      rows.filter((r) => {
        if (outletId && 'outlet_id' in r && r.outlet_id !== outletId && r.outlet_id !== 'all' && !r.outlet_id?.split(/,\s*/).includes(outletId)) return false
        const d = r.business_date || r.invoice_date || r.created_date
        if (d && (d < start || d > end)) return false
        return Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase())
      }),
    [rows, outletId, start, end, q],
  )
  useEffect(() => setPage(0), [tab, outletId, start, end, q, fetchedAt])
  const cols = Object.keys(rows[0] || {})
  const last = Math.max(0, Math.ceil(shown.length / 25) - 1)
  const p = Math.min(page, last)
  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="text-sm font-semibold">
          Source tables
          <select aria-label="Finance source table" value={tab} onChange={(e) => setTab(e.target.value)} className="ml-3 max-w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] p-2 text-xs">
            {SOURCE_TABS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <input aria-label="Search source records" placeholder="Search source records" value={q} onChange={(e) => setQ(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-2 text-xs" />
      </div>
      <p className="my-3 text-xs text-[var(--ink-soft)]">Dated transaction tables follow the selected period. Snapshot and window tables retain their own dates. Source rows are separate views; do not add them to revenue. Capture status is available above.</p>
      {loading ? (
        <p role="status">Loading {tab}…</p>
      ) : err ? (
        <p role="alert" className="text-sm text-[var(--crimson)]">{err}</p>
      ) : (
        <>
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead><tr>{cols.map((c) => <th key={c} className="whitespace-nowrap border-b border-[var(--line)] px-3 py-2">{c.replace(/_/g, ' ')}</th>)}</tr></thead>
              <tbody>
                {shown.slice(p * 25, p * 25 + 25).map((r, i) => (
                  <tr key={i}>{cols.map((c) => <td key={c} className="min-w-[100px] max-w-sm break-words border-b border-[var(--line)] px-3 py-2 align-top">{r[c] || '—'}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <span>{shown.length} source records · Page {p + 1} of {last + 1}</span>
            <div className="flex gap-3">
              <button type="button" disabled={!p} onClick={() => setPage(p - 1)} className="disabled:opacity-40">Previous</button>
              <button type="button" disabled={p >= last} onClick={() => setPage(p + 1)} className="disabled:opacity-40">Next</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
