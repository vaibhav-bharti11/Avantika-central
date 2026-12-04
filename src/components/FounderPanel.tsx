import { useMemo, useState } from 'react'
import type { CompanyId } from '../data/types'
import { channelSplit, formatINR, istToday, outletFor, periodFor, tenderSplit } from '../data/sheet'
import type { SheetRow } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { saveTarget, useFounderData } from '../hooks/useFounderData'
import {
  THRESHOLD_KEYS, bankWithdrawals, buildAlerts, categoryMix, dayEndGaps, expenseWindow, marginAfterPurchases,
  num, pacing, parseThresholds, payables, priceMovers, ratingViews, recordedExpenses, stockView, topSuppliers, REVIEW_BUSINESS,
} from '../data/founder'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'
const OUTLET_NAME: Partial<Record<CompanyId, string>> = { basque: 'Basque', kampai: 'Kampai', embassyR: 'Embassy Restaurant' }

function Stat({ v, l, note }: { v: string; l: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{v}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{l}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

function Card({ title, sub, children, empty, flag }: { title: string; sub: string; children?: React.ReactNode; empty?: string; flag?: string }) {
  return (
    <section className={CARD}>
      <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{title}</h3>
      <p className="text-xs text-[var(--ink-soft)]">{sub}</p>
      {empty ? <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">{empty}</p> : <div className="mt-4">{children}</div>}
      {flag && !empty && <p className="mt-3 text-[10px] text-[var(--ink-soft)]">{flag}</p>}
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
  const valid = /^\d{5,9}$/.test(digits) && Number(digits) >= 10000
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

export function FounderPanel({ companyId }: { companyId: CompanyId }) {
  const { days, channels, tenders, sys } = useSheet()
  const { data: f, loading, failed, addTarget } = useFounderData()
  const outlet = outletFor(companyId)
  const outletName = OUTLET_NAME[companyId]
  const today = istToday()
  const per = periodFor('this_month', today)

  const m = useMemo(() => {
    const margin = outlet ? marginAfterPurchases(f.purchases, days, outlet) : null
    const pay = outlet ? payables(f.purchases, f.suppliers, outlet) : null
    const thr = parseThresholds(f.thresholds)
    const ratings = ratingViews(f.ratings, companyId)
    const att = outletName ? (sys.SysAttendanceDaily ?? []).filter((r) => r.outlet === outletName) : []
    const svc = outletName ? (sys.SysServiceDaily ?? []).filter((r) => r.outlet === outletName) : []
    return {
      margin, pay, thr, ratings, att, svc,
      mix: outlet ? categoryMix(f.materials, outlet) : null,
      sup: outlet ? topSuppliers(f.purchases, outlet) : [],
      movers: outlet ? priceMovers(f.purchaseLines, outlet) : [],
      exp: outlet ? recordedExpenses(f.expenseCats, outlet) : [],
      expWin: outlet ? expenseWindow(f.expenseCats, outlet) : null,
      bank: outlet ? bankWithdrawals(f.cashCats, outlet) : 0,
      dayEnd: outlet ? dayEndGaps(f.dayEnd, days, outlet) : null,
      stock: outlet ? stockView(f.stock, outlet) : null,
      pace: outlet ? pacing(f.targets, days, outlet, today) : null,
      ch: channelSplit(channels, outlet, per.start, per.end),
      tn: outlet ? tenderSplit(tenders, outlet, per.start, per.end) : [],
      reviews: f.reviews.filter((r) => r.business === REVIEW_BUSINESS[companyId]).slice(0, 3),
    }
  }, [f, days, channels, tenders, sys, outlet, outletName, companyId, today, per.start, per.end])

  const alerts = buildAlerts({
    outletId: outlet, days, today, thresholds: m.thr, ratings: m.ratings, attendance: m.att, service: m.svc, margin: m.margin, pay: m.pay,
  })
  const noFin = !outlet
  const allUnpaid = !!(m.margin && m.pay && m.pay.invoiceOutstanding >= m.margin.purchases * 0.99)
  const mg = m.margin
  const marginFlag = mg
    ? `${mg.start} to ${mg.end}, ${mg.invoices} saved invoices${mg.cancelledSkipped ? ` (${mg.cancelledSkipped} cancelled skipped)` : ''}. Sales cover ${mg.salesDays} of ${mg.expectedDays} days${mg.partialDays ? `, ${mg.partialDays} flagged partial, so net sales are understated` : ''}.`
    : undefined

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
        <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Your limits</p>
        <Rows rows={THRESHOLD_KEYS.map((k) => [k.label, m.thr[k.key] != null ? `${m.thr[k.key]} ${k.unit}` : 'not set'])} />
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
          <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">No target set for {today.slice(0, 7)}. Set one below and pacing will show here.</p>
        )}
        {outlet && <TargetForm outlet={outlet} current={m.pace?.target} onSaved={addTarget} />}
      </Card>

      <Card
        title="Margin after purchases"
        sub="Net sales minus saved purchase invoices over the dates purchases cover. This is not full profit: payroll, rent and most expenses are not in the sheet."
        empty={noFin ? 'No finance outlet for this business.' : !mg ? 'No purchase invoices in the sheet for this outlet.' : undefined}
        flag={marginFlag}
      >
        {mg && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <Stat v={formatINR(mg.netSales)} l="Net sales" />
              <Stat v={formatINR(mg.purchases)} l="Purchases" />
              <Stat v={formatINR(mg.netSales - mg.purchases)} l="Margin after purchases" note={mg.coverageOk ? undefined : 'Understated sales, so the real margin is higher'} />
              <Stat v={pct(mg.purchasePct)} l="Purchases % of net sales" note={mg.coverageOk ? undefined : 'Not reliable: sales or purchases are incomplete'} />
            </div>
            {m.exp.length > 0 && (
              <>
                <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Expenses recorded in Petpooja ({m.expWin}, a different window)</p>
                <Rows rows={m.exp.slice(0, 5).map((e) => [e.category, formatINR(e.amount)])} />
              </>
            )}
          </>
        )}
      </Card>

      <Card
        title="Food cost: where purchases go"
        sub="Purchase mix, biggest suppliers and items whose price moved."
        empty={noFin ? 'No finance outlet for this business.' : !m.mix && !m.sup.length ? 'No purchase data for this outlet.' : undefined}
        flag={m.mix ? `Mix is from ${m.mix.start} to ${m.mix.end}. Suppliers and price moves use ${mg?.start} to ${mg?.end}. It is purchases against sales, not recipe cost: ingredients are not linked to menu items.` : undefined}
      >
        <div className="grid gap-6 md:grid-cols-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">By category</p>
            <Rows rows={(m.mix?.rows ?? []).map((r) => [r.label, `${formatINR(r.amount)} (${r.share.toFixed(0)}%)`])} />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Top suppliers</p>
            <Rows rows={m.sup.map((r) => [r.label, `${formatINR(r.amount)} (${r.share.toFixed(0)}%)`])} />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Price moves of 10% or more (may be a pack-size change)</p>
            {m.movers.length ? <Rows rows={m.movers.map((r) => [`${r.name} /${r.unit}`, `${r.from.toFixed(0)} to ${r.to.toFixed(0)} (${r.pct > 0 ? '+' : ''}${r.pct.toFixed(0)}%)`])} /> : <p className="mt-3 text-xs text-[var(--ink-soft)]">None found.</p>}
          </div>
        </div>
      </Card>

      <Card
        title="Cash & payables"
        sub="What is owed to suppliers, how customers paid, and whether day-end totals match."
        empty={noFin ? 'No finance outlet for this business.' : undefined}
        flag={m.pay ? `Unpaid means Petpooja shows no payment recorded. Payments made outside Petpooja will not appear. Supplier balances window: ${m.pay.vendorWindow ?? 'none'}.` : undefined}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat v={mg ? formatINR(m.pay?.invoiceOutstanding ?? 0) : '—'} l="Open on saved invoices" note={!mg ? 'No purchase invoices for this outlet' : allUnpaid ? 'Petpooja shows no payment on any invoice, so this likely overstates what is owed' : m.pay?.invoicesOpen ? `${m.pay.invoicesOpen} invoices, oldest ${m.pay.oldestOpen}` : undefined} />
          <Stat v={m.pay?.vendorWindow ? formatINR(m.pay.vendorTotal) : '—'} l="Pending per supplier ledger" note={m.pay?.vendorWindow ? undefined : 'No supplier ledger for this outlet'} />
          <Stat v={m.bank ? formatINR(m.bank) : '—'} l="Cash banked (all recorded)" note={m.bank ? undefined : 'No bank withdrawals recorded for this outlet'} />
        </div>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Owed, by supplier</p>
            <Rows rows={(m.pay?.topVendors ?? []).map((v) => [v.vendor, formatINR(v.pending)])} />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">How customers paid, this month</p>
            {m.tn.length ? <Rows rows={m.tn.slice(0, 6).map((r) => [r.label, formatINR(r.amount)])} /> : <p className="mt-3 text-xs text-[var(--ink-soft)]">No payment rows this month.</p>}
          </div>
        </div>
        <p className="mt-4 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Day-end check</p>
        {m.dayEnd && m.dayEnd.compared > 0 ? (
          <>
            <p className="mt-2 text-xs text-[var(--ink-soft)]">{m.dayEnd.compared} days compared with the day-end total; {m.dayEnd.gaps.length ? `${m.dayEnd.gaps.length}+ differ by 1% or more:` : 'none differ by 1% or more.'}{m.dayEnd.blank ? ` ${m.dayEnd.blank} day-end totals were blank in the source.` : ''}</p>
            <Rows rows={m.dayEnd.gaps.map((g) => [g.date, `${formatINR(g.reported)} vs ${formatINR(g.sheet)} (${g.diffPct.toFixed(1)}%)`])} />
          </>
        ) : (
          <p className="mt-2 text-xs text-[var(--ink-soft)]">No day-end totals in the sheet for this outlet.</p>
        )}
      </Card>

      <Card
        title="Stock & wastage"
        sub="Stock on hand by value."
        empty={noFin ? 'No finance outlet for this business.' : !m.stock ? 'No stock snapshot for this outlet.' : undefined}
        flag={m.stock ? `Snapshot of ${m.stock.date}. ${m.stock.verified} of ${m.stock.items} items are physically counted; the rest are book values. Reorder levels are not in the source, so there are no low-stock alerts.` : undefined}
      >
        {m.stock && (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-3">
              <Stat v={formatINR(m.stock.value)} l="Stock value" note={`${m.stock.items} items`} />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">By category</p>
              <Rows rows={m.stock.byCategory.map((r) => [r.label, `${formatINR(r.amount)} (${r.share.toFixed(0)}%)`])} />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">Biggest holdings</p>
              <Rows rows={m.stock.top.map((r) => [`${r.name} (${r.qty})`, formatINR(r.value)])} />
            </div>
          </div>
        )}
        <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
          Wastage: no data source yet. To connect it, log wastage in Petpooja inventory (or a simple wastage form), and it can be added here.
        </p>
      </Card>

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
        sub="Google rating and review count per listing. Walk-in feedback is under Systems."
        empty={m.ratings.length ? undefined : 'No Google rating history for this business.'}
        flag="Only a few featured reviews per listing are visible without the owner's Google login. Rating and count are accurate."
      >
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

      <Card
        title="Staff & payroll"
        sub="Attendance from GeoAttend."
        empty={!outletName ? 'No attendance feed for this business.' : !m.att.length ? `${outletName} has no outlet in GeoAttend yet, so there is no attendance data.` : undefined}
      >
        {m.att.length > 0 && (() => {
          const w = last(m.att, 7)
          const tot = w.reduce((t, r) => t + num(r.staff_total), 0)
          const pres = w.reduce((t, r) => t + num(r.present), 0)
          const abs = w.reduce((t, r) => t + num(r.absent), 0)
          const late = w.reduce((t, r) => t + num(r.late), 0)
          return (
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat v={pct(tot ? (100 * pres) / tot : null)} l="Present, last 7 days" note={`${w.length} days to ${w[w.length - 1].date_ist}`} />
              <Stat v={pct(tot ? (100 * abs) / tot : null)} l="Absent" />
              <Stat v={pct(tot ? (100 * late) / tot : null)} l="Late" />
            </div>
          )
        })()}
        <p className="mt-4 rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
          Payroll cost: no data source yet. To connect it, share a monthly salary sheet per outlet (name-free totals are enough: month, outlet, gross pay) and payroll % of sales will show here.
        </p>
      </Card>

      <Card title="Marketing return" sub="Follower growth against sales is under Revenue vs Social.">
        <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
          Ad spend and cost per customer: no data source yet. To connect it, add monthly ad spend per business (a sheet row is enough), or connect Instagram and Meta Ads Insights. Until then no return figure is shown.
        </p>
      </Card>

      <Card title="Catering pipeline & compliance" sub="Needs sources the sheet does not have.">
        <div className="space-y-3 text-xs text-[var(--ink-soft)]">
          {companyId === 'embassyC' && (
            <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3">Catering tenders and orders: no data source yet. To connect it, share a list of enquiries and confirmed events (date, client type, value, status) and the pipeline will show here.</p>
          )}
          <p className="rounded-xl bg-[var(--bg-soft)] px-4 py-3">Licences and compliance (FSSAI, fire, liquor, pest control): no data source yet. To connect it, share a register with licence, outlet and expiry date, and expiry alerts will show here.</p>
        </div>
      </Card>
    </div>
  )
}
