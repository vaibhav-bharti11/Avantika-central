import { useMemo, useState } from 'react'
import type { CompanyId } from '../data/types'
import { outletKey } from '../data/feeds'
import { channelSplit, formatINR, istToday, outletFor, periodFor } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { saveLimit, saveTarget, useFounderData } from '../hooks/useFounderData'
import { THRESHOLD_KEYS, pacing, parseThresholds, ratingViews, REVIEW_BUSINESS } from '../data/founder'
import { outletAlerts } from '../data/outletAlerts'
import { useFeeds } from '../hooks/useFeeds'
import { NoData } from './ui'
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
      {unsourced ? <div className="mt-4"><NoData /></div> : empty ? <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">{empty}</p> : <div className="mt-4">{children}</div>}
      {flag && !empty && !unsourced && <p className="mt-3 text-[10px] text-[var(--ink-soft)]">{flag}</p>}
    </section>
  )
}

const pct = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(d)}%`)

/**
 * One limit, with the subtle edit the brief asks for: the value is text until Edit is pressed, then a
 * small field saves on Enter or Save. Nothing changes on screen until the server confirms the row.
 */
function LimitRow({ k, value, gap, onSaved }: { k: { key: string; label: string; unit: string }; value?: number; gap: string; onSaved: (row: SheetRow) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value != null ? String(value) : '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const decimals = k.key === 'min_google_rating' ? 2 : 0
  const text = draft.trim()
  const shaped = decimals ? /^\d{1,6}(\.\d{1,2})?$/ : /^\d{1,6}$/
  const floor = k.key.startsWith('max_') ? 0 : 1
  const valid = shaped.test(text) && Number(text) >= floor
  const save = async () => {
    setBusy(true)
    setMsg(null)
    const r = await saveLimit({ key: k.key, value: Number(text) })
    setBusy(false)
    if (r.ok) {
      onSaved(r.row)
      setMsg({ ok: true, text: `Saved: ${r.row.value} ${k.unit}.` })
      setOpen(false)
    } else setMsg({ ok: false, text: r.message })
  }
  return (
    <div className="rounded-xl px-1 py-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="min-w-0 truncate">{k.label}</span>
        <span className="flex shrink-0 items-center gap-2 text-[var(--ink)]">
          {value != null ? `${value} ${k.unit}` : 'not set'}
          <button
            type="button"
            onClick={() => { setOpen(!open); setDraft(value != null ? String(value) : ''); setMsg(null) }}
            className="rounded-lg border border-[var(--line)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-soft)] hover:border-[var(--gold)] hover:text-[var(--ink)]"
            aria-expanded={open}
          >
            {open ? 'Close' : 'Edit'}
          </button>
        </span>
      </div>
      {open && (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); if (valid && !busy) void save() }}
        >
          <input
            inputMode="decimal"
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setMsg(null) }}
            aria-label={`${k.label} in ${k.unit}`}
            aria-invalid={!valid}
            placeholder={k.unit === 'INR' ? 'e.g. 1200' : k.unit === 'stars' ? 'e.g. 4.2' : 'e.g. 90'}
            className="w-28 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 py-1 text-sm tabular-nums text-[var(--ink)]"
          />
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{k.unit}</span>
          <button type="submit" disabled={!valid || busy} className="rounded-lg bg-[var(--ink)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--bg)] disabled:opacity-40">
            {busy ? 'Saving…' : 'Save'}
          </button>
          {!valid && text !== '' && <span className="text-[10px] text-[var(--crimson)]">A number{decimals ? ' with up to two decimals' : ''}{floor ? `, at least ${floor}` : ''}.</span>}
        </form>
      )}
      {msg && <p role="status" className={`mt-1 text-[10px] font-semibold ${msg.ok ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'}`}>{msg.text}</p>}
      {gap && <p className="mt-1 text-[10px] text-[var(--ink-faint)]">{gap}</p>}
    </div>
  )
}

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


export function FounderPanel({ companyId, outletId }: { companyId: CompanyId; outletId?: string }) {
  const { days, channels, sys } = useSheet()
  const { data: f, loading, failed, addTarget, addLimit } = useFounderData()
  const feeds = useFeeds()
  const outlet = outletId ?? outletFor(companyId)
  const today = istToday()
  const per = periodFor('this_month', today)

  const m = useMemo(() => {
    const ratings = ratingViews(f.ratings, companyId)
    return {
      ratings,
      // A limit saved from this page wins over the workbook row, so the newest edit is what is checked.
      thr: parseThresholds([...f.thresholds, ...f.limits]),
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
      case 'min_apc': return days.some((d) => d.covers !== null) ? '' : ' — not running: no cover count in the sheet'
      case 'min_google_rating': return m.ratings.length ? '' : ' — not running: no rating rows'
      case 'max_absent_pct':
        return (sys.SysAttendanceDaily ?? []).some((r) => outletKey(r.outlet) === companyId && String(r.absent ?? '').trim() !== '')
          ? ''
          : ' — not running: no closed day with an absence figure'
      case 'min_service_completion_pct': return svc ? '' : ' — not running: no service report rows'
      case 'max_missed_reports_7d': return svc ? '' : ' — not running: no service report rows'
      case 'max_empty_event_nights_7d': return feeds.events.rows.length ? '' : ' — not running: no events source'
      default: return ''
    }
  }

  const alerts = outletAlerts(companyId, { founder: f, days, sys, today, spend: feeds.spend.rows, leads: feeds.leads.rows, events: feeds.events.rows, service: feeds.reports.rows })
  const noFin = !outlet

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
        <div className="mt-1 space-y-1 text-xs text-[var(--ink-soft)]">
          {THRESHOLD_KEYS.map((k) => (
            <LimitRow key={`${k.key}-${m.thr[k.key] ?? 'unset'}`} k={k} value={m.thr[k.key]} gap={limitGap(k.key)} onSaved={addLimit} />
          ))}
        </div>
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
    </div>
  )
}
