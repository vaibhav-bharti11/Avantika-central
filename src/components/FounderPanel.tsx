import { useMemo, useState } from 'react'
import type { CompanyId } from '../data/types'
import { forOutlet, outletKey } from '../data/feeds'
import { channelSplit, formatINR, istToday, outletFor, periodFor } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { saveTarget, useFounderData } from '../hooks/useFounderData'
import { THRESHOLD_KEYS, marginAfterPurchases, num, pacing, parseThresholds, payables, ratingViews, REVIEW_BUSINESS } from '../data/founder'
import { groupHealth } from '../hooks/useBrandHealth'
import { zomatoSplit } from '../data/kpis'
import { outletAlerts } from '../data/outletAlerts'
import { useFeeds } from '../hooks/useFeeds'
import { Phase2Lock } from './ui'
import { MAX_TARGET, MIN_TARGET, targetInBounds } from '../data/targetBounds'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

function Stat({ v, l, note }: { v: string; l: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{v}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{l}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

function Card({ title, sub, children, empty, unsourced, flag }: { title: string; sub: string; children?: React.ReactNode; empty?: string; unsourced?: boolean; flag?: string }) {
  return (
    <section className={CARD}>
      <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-soft)]">{sub}</p>
      {/* No source at all takes the shared lock; an empty answer keeps its sentence. */}
      {unsourced ? <div className="mt-4"><Phase2Lock /></div> : empty ? <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">{empty}</p> : <div className="mt-4">{children}</div>}
      {flag && !empty && !unsourced && <p className="mt-3 text-[10px] text-[var(--ink-soft)]">{flag}</p>}
    </section>
  )
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <div className="mt-3 space-y-1 text-xs text-[var(--ink-soft)]">
      {rows.map(([a, b]) => (
        <div key={a} className="flex justify-between gap-3"><span className="truncate">{a}</span><span className="shrink-0 text-[var(--ink)]">{b}</span></div>
      ))}
    </div>
  )
}

const pct = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(d)}%`)
const last = <T,>(a: T[], k: number) => a.slice(Math.max(0, a.length - k))

function TargetForm({ outlet, current, onSaved }: { outlet: string; current?: number; onSaved: (r: SheetRow) => void }) {
  const thisMonth = istToday().slice(0, 7)
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(thisMonth)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const months = Array.from({ length: 8 }, (_, i) => {
    const [y, m] = thisMonth.split('-').map(Number)
    return new Date(Date.UTC(y, m - 2 + i, 1)).toISOString().slice(0, 7)
  })
  const digits = amount.replace(/[,\s]/g, '')
  // Exactly the server's bounds: 10,000 to 1,00,00,000.
  const valid = targetInBounds(digits)
  const outOfRange = digits.length > 0 && /^\d+$/.test(digits) && !valid
  const submit = async () => {
    setBusy(true)
    setMsg(null)
    const r = await saveTarget({ outlet_id: outlet, month, target_net_sales: Number(digits) })
    setBusy(false)
    if (r.ok) {
      onSaved(r.row)
      setMsg({ ok: true, text: `Saved: ${formatINR(Number(r.row.target_net_sales))} for ${r.row.month}.` })
      setAmount('')
    } else setMsg({ ok: false, text: r.message })
  }
  return (
    <div className="mt-4">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bg)]">
          {current ? 'Change target' : 'Set target'}
        </button>
      ) : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (valid && !busy) void submit() }}>
          <label className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            Month
            <select value={month} onChange={(e) => setMonth(e.target.value)} className="mt-1 block rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]">
              {months.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            Target net sales (₹)
            <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 2500000" className="mt-1 block w-44 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)]" />
          </label>
          <button type="submit" disabled={!valid || busy} className="rounded-xl bg-[var(--ink)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--bg)] disabled:opacity-40">{busy ? 'Saving…' : 'Save target'}</button>
          {outOfRange && <p className="w-full text-[10px] text-[#7a2c1c]">A target must be between {formatINR(MIN_TARGET)} and {formatINR(MAX_TARGET)}.</p>}
          <button type="button" onClick={() => { setOpen(false); setMsg(null) }} className="px-2 py-2 text-xs text-[var(--ink-soft)]">Close</button>
        </form>
      )}
      {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-[var(--ink)]' : 'text-[#7a2c1c]'}`}>{msg.text}</p>}
      {open && <p className="mt-2 text-[10px] text-[var(--ink-soft)]">Each save adds a dated row to a separate private Avantika Targets workbook. The newest row for a month is used and older rows stay as history.</p>}
    </div>
  )
}

function Spark({ v }: { v: number[] }) {
  if (v.length < 2) return null
  const min = Math.min(...v)
  const max = Math.max(...v)
  const pts = v.map((x, i) => `${(100 * i) / (v.length - 1)},${max === min ? 20 : 40 - (36 * (x - min)) / (max - min)}`).join(' ')
  return <svg viewBox="0 0 100 44" className="mt-2 h-10 w-full" preserveAspectRatio="none" role="img" aria-label="rating trend"><polyline fill="none" stroke="var(--gold)" strokeWidth="2" points={pts} /></svg>
}

export function FounderPanel({ companyId, outletId }: { companyId: CompanyId; outletId?: string }) {
  const { days, channels, sys } = useSheet()
  const { data: f, loading, failed, addTarget } = useFounderData()
  const feeds = useFeeds()
  const outlet = outletId ?? outletFor(companyId)
  const today = istToday()
  const per = periodFor('this_month', today)

  const m = useMemo(() => {
    const ratings = ratingViews(f.ratings, companyId)
    return {
      ratings,
      thr: parseThresholds(f.thresholds),
      pace: outlet ? pacing(f.targets, days, outlet, today) : null,
      ch: channelSplit(channels, outlet, per.start, per.end),
      reviews: f.reviews.filter((r) => r.business === REVIEW_BUSINESS[companyId]).slice(0, 3),
    }
  }, [f, days, channels, outlet, companyId, today, per.start, per.end])

  /* A limit whose source is missing cannot fire, and a silent check reads as all clear. So say which
     ones are not running, and why, next to the limit itself. */
  const limitGap = (key: string) => {
    const svc = feeds.reports.rows.length > 0
    switch (key) {
      case 'sales_drop_pct': return days.length ? '' : ' — not running: no finance days'
      case 'min_google_rating': return m.ratings.length ? '' : ' — not running: no rating rows'
      case 'max_absent_pct':
        return (sys.SysAttendanceDaily ?? []).some((r) => outletKey(r.outlet) === companyId && String(r.absent ?? '').trim() !== '')
          ? ''
          : ' — not running: no closed day with an absence figure'
      case 'min_service_completion_pct': return svc ? '' : ' — not running: no service report rows'
      case 'max_purchase_pct': return outlet && marginAfterPurchases(f.purchases, days, outlet)?.coverageOk ? '' : ' — not running: purchase data is older than the sales window'
      case 'max_open_payables': return outlet && payables(f.purchases, f.suppliers, outlet) ? '' : ' — not running: no supplier balances for this business'
      case 'max_cost_per_lead': return feeds.leads.rows.length && feeds.spend.rows.length ? '' : ' — not running: no leads or marketing spend'
      case 'max_missed_reports_7d': return svc ? '' : ' — not running: no service report rows'
      case 'max_empty_event_nights_7d': return feeds.events.rows.length ? '' : ' — not running: no events source'
      default: return ''
    }
  }

  const alerts = outletAlerts(companyId, { founder: f, days, sys, today, spend: feeds.spend.rows, leads: feeds.leads.rows, events: feeds.events.rows, service: feeds.reports.rows })
  const noFin = !outlet
  const zomato = zomatoSplit(groupHealth(forOutlet(feeds.health.rows, companyId), 'channel'))

  return (
    <div className="space-y-6">
      {loading && <p className={`${CARD} text-sm text-[var(--ink-soft)]`}>Loading purchases, stock, ratings and inputs from the sheet…</p>}
      {failed.length > 0 && !loading && (
        <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-[11px] text-[var(--ink-soft)]">
          Not in the sheet yet or not readable: {failed.join(', ')}. Sections that need them show an empty state.
        </p>
      )}

      <Card title="Alerts & exceptions" sub="Data-health checks run always. Business alerts run only on limits you set." empty={undefined}>
        {alerts.length ? (
          <ul className="space-y-2 text-sm">
            {alerts.map((a) => (
              <li key={a.key} className={`rounded-xl px-4 py-2 ${a.severity === 'warn' ? 'bg-[#f6e3de] text-[#7a2c1c]' : 'bg-[var(--bg-soft)] text-[var(--ink-soft)]'}`}>{a.text}</li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">Nothing flagged on the checks that can run.</p>
        )}
        <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Set limits</p>
        <Rows rows={THRESHOLD_KEYS.map((k) => [k.label, `${m.thr[k.key] != null ? `${m.thr[k.key]} ${k.unit}` : 'not set'}${limitGap(k.key)}`])} />
        <p className="mt-2 text-[10px] text-[var(--ink-faint)]">A limit marked “not running” has no source to check against yet, so it is not saying all is well.</p>
      </Card>

      <Card
        title="Target & pacing"
        sub="Monthly net sales target against month to date and run-rate."
        empty={noFin ? 'No finance outlet for this business, so there is nothing to pace.' : undefined}
        flag={m.pace ? `${m.pace.daysObserved} of ${Math.min(Number(today.slice(8, 10)), m.pace.daysInMonth)} days observed${m.pace.partialDays ? `, ${m.pace.partialDays} flagged partial, so month to date is understated` : ''}.` : undefined}
      >
        {m.pace ? (
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat v={formatINR(m.pace.target)} l="Target" />
            <Stat v={formatINR(m.pace.mtd)} l="Month to date" note={`Pace to date ${formatINR(m.pace.paceTargetToDate)}`} />
            <Stat v={pct(m.pace.vsPacePct)} l="Vs pace" />
            <Stat v={formatINR(m.pace.runRate)} l="Run-rate for month" />
          </div>
        ) : (
          <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">No target is recorded for {today.slice(0, 7)}.</p>
        )}
        {outlet && <TargetForm outlet={outlet} current={m.pace?.target} onSaved={addTarget} />}
      </Card>

      <Card
        title="Margin, food cost, stock and purchases"
        sub="Net sales against purchases, where the purchase money goes, stock on hand and what was thrown away."
        unsourced
      />

      <Card
        title="Channels & aggregators"
        sub="Where this month's sales came from."
        empty={noFin ? 'No finance outlet for this business.' : !m.ch.length ? 'No channel rows this month.' : undefined}
        flag={`${per.start} to ${per.end}. Aggregator commission and settlement payouts are not in the sheet, so true aggregator margin cannot be shown.`}
      >
        {(() => {
          const tot = m.ch.reduce((t, r) => t + r.amount, 0)
          return <Rows rows={m.ch.map((r) => [`${r.label}${r.orders ? ` (${r.orders} orders)` : ''}`, `${formatINR(r.amount)} (${tot > 0 ? ((100 * r.amount) / tot).toFixed(0) : 0}%)`])} />
        })()}
      </Card>

      <Card
        title="Reputation"
        sub="Google rating per listing, and Zomato dine-in and delivery ratings. Walk-in feedback is under Systems."
        flag="Only a few featured reviews per listing are visible without the owner's Google login. Rating and count are accurate."
      >
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          {([['Zomato dine-in', zomato.dineIn], ['Zomato delivery', zomato.delivery]] as const).map(([name, z]) => (
            <div key={name} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-[var(--ink-soft)]">{name}</span>
                <span className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{z ? `${z.rating.toFixed(1)} ★` : '—'}</span>
              </div>
              <div className="text-[10px] text-[var(--ink-soft)]">{z ? `${z.count.toLocaleString('en-IN')} ratings, latest export` : 'Not rated yet'}</div>
            </div>
          ))}
        </div>
        {!m.ratings.length && <p className="text-xs text-[var(--ink-soft)]">No Google rating history for this business.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {m.ratings.map((r) => (
            <div key={r.listing} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[var(--ink-soft)]">{r.listing}</span>
                <span className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{r.latest.toFixed(1)} ★</span>
              </div>
              <div className="text-[10px] text-[var(--ink-soft)]">
                {r.count} reviews as of {r.date}
                {r.countWeekAgo != null ? `, ${r.count - r.countWeekAgo >= 0 ? '+' : ''}${r.count - r.countWeekAgo} in 7 days` : ''}
                {r.weekAgo != null && r.weekAgo !== r.latest ? `, rating was ${r.weekAgo.toFixed(1)} a week ago` : ''}
              </div>
              <Spark v={last(r.series, 30)} />
            </div>
          ))}
        </div>
        {m.reviews.length > 0 && (
          <>
            <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Featured reviews (names left out)</p>
            <ul className="mt-2 space-y-2 text-xs text-[var(--ink-soft)]">
              {m.reviews.map((r: SheetRow) => (
                <li key={r.dedup_key} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                  <span className="text-[var(--ink)]">{'★'.repeat(Math.round(num(r.star_rating)))}</span> {r.review_date}: {r.review_text.length > 160 ? `${r.review_text.slice(0, 160)}…` : r.review_text}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  )
}
