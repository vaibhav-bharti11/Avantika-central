import type { FinanceDay, SheetRow } from './sheet'

/** Pure calculations for the Founder Desk. Everything here reads sheet rows only; nothing is invented. */

export const num = (v: string | undefined): number => {
  const x = Number(v)
  return v !== undefined && v.trim() !== '' && Number.isFinite(x) ? x : 0
}
const hasNum = (v: string | undefined) => v !== undefined && v.trim() !== '' && Number.isFinite(Number(v))

export interface FounderTabs {
  purchases: SheetRow[]
  purchaseLines: SheetRow[]
  materials: SheetRow[]
  expenseCats: SheetRow[]
  cashCats: SheetRow[]
  suppliers: SheetRow[]
  stock: SheetRow[]
  dayEnd: SheetRow[]
  ratings: SheetRow[]
  reviews: SheetRow[]
  targets: SheetRow[]
  thresholds: SheetRow[]
}

export const EMPTY_FOUNDER: FounderTabs = {
  purchases: [], purchaseLines: [], materials: [], expenseCats: [], cashCats: [], suppliers: [],
  stock: [], dayEnd: [], ratings: [], reviews: [], targets: [], thresholds: [],
}

/* ───────────── margin after purchases ───────────── */

export interface MarginResult {
  start: string
  end: string
  purchases: number
  netSales: number
  marginPct: number | null
  purchasePct: number | null
  invoices: number
  cancelledSkipped: number
  salesDays: number
  expectedDays: number
  partialDays: number
  coverageOk: boolean
}

const spanDays = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1

/** Net sales minus saved purchase invoices over the dates the purchase data covers. Not a full profit figure. */
export function marginAfterPurchases(purchases: SheetRow[], days: FinanceDay[], outletId: string): MarginResult | null {
  const inv = purchases.filter((r) => r.outlet_id === outletId && /^\d{4}-\d{2}-\d{2}$/.test(r.invoice_date ?? ''))
  const saved = inv.filter((r) => r.status !== 'Cancelled')
  if (!saved.length) return null
  const dates = saved.map((r) => r.invoice_date).sort()
  const start = dates[0]
  const end = dates[dates.length - 1]
  const d = days.filter((x) => x.outletId === outletId && x.date >= start && x.date <= end)
  const netSales = d.reduce((t, x) => t + x.netSales, 0)
  const total = saved.reduce((t, r) => t + num(r.total_amount), 0)
  const expectedDays = spanDays(start, end)
  const partialDays = d.filter((x) => x.partial).length
  const coverageOk = d.length >= expectedDays * 0.95 && partialDays === 0
  return {
    start, end, purchases: total, netSales,
    marginPct: netSales > 0 ? ((netSales - total) / netSales) * 100 : null,
    purchasePct: netSales > 0 ? (total / netSales) * 100 : null,
    invoices: saved.length,
    cancelledSkipped: inv.length - saved.length,
    salesDays: d.length, expectedDays, partialDays, coverageOk,
  }
}

/* ───────────── purchase mix, suppliers, price movers ───────────── */

export interface Slice { label: string; amount: number; share: number }

function slices(map: Map<string, number>, top: number): Slice[] {
  const total = [...map.values()].reduce((a, b) => a + b, 0)
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([label, amount]) => ({ label, amount, share: total > 0 ? (100 * amount) / total : 0 }))
}

export function categoryMix(materials: SheetRow[], outletId: string, top = 8): { rows: Slice[]; start: string; end: string } | null {
  const rows = materials.filter((r) => r.outlet_id === outletId)
  if (!rows.length) return null
  const m = new Map<string, number>()
  for (const r of rows) m.set(r.category || 'Uncategorised', (m.get(r.category || 'Uncategorised') ?? 0) + num(r.net_amount))
  return { rows: slices(m, top), start: rows[0].window_start, end: rows[0].window_end }
}

export function topSuppliers(purchases: SheetRow[], outletId: string, top = 6): Slice[] {
  const m = new Map<string, number>()
  for (const r of purchases) {
    if (r.outlet_id !== outletId || r.status === 'Cancelled') continue
    const k = (r.supplier_name || 'Unknown').trim()
    m.set(k, (m.get(k) ?? 0) + num(r.total_amount))
  }
  return slices(m, top)
}

export interface PriceMove { name: string; unit: string; from: number; to: number; pct: number; fromDate: string; toDate: string }

/** Materials bought at least twice where the unit price moved at least minPct between first and last purchase. */
export function priceMovers(lines: SheetRow[], outletId: string, minPct = 10, top = 6): PriceMove[] {
  const by = new Map<string, SheetRow[]>()
  for (const r of lines) {
    if (r.outlet_id !== outletId || r.purchase_status === 'Cancelled' || !hasNum(r.unit_price) || num(r.unit_price) <= 0) continue
    const k = `${r.material_name}|${r.unit}`
    by.set(k, [...(by.get(k) ?? []), r])
  }
  const out: PriceMove[] = []
  for (const [k, rs] of by) {
    if (rs.length < 2) continue
    rs.sort((a, b) => a.invoice_date.localeCompare(b.invoice_date))
    const a = rs[0]
    const b = rs[rs.length - 1]
    if (a.invoice_date === b.invoice_date) continue
    const from = num(a.unit_price)
    const to = num(b.unit_price)
    const pct = ((to - from) / from) * 100
    if (Math.abs(pct) >= minPct) out.push({ name: k.split('|')[0], unit: b.unit, from, to, pct, fromDate: a.invoice_date, toDate: b.invoice_date })
  }
  return out.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct)).slice(0, top)
}

/* ───────────── payables, cash, day-end ───────────── */

export interface Payables {
  invoiceOutstanding: number
  invoicesOpen: number
  oldestOpen: string | null
  topVendors: { vendor: string; pending: number }[]
  vendorTotal: number
  vendorWindow: string | null
}

export function payables(purchases: SheetRow[], suppliers: SheetRow[], outletId: string): Payables {
  const open = purchases.filter((r) => r.outlet_id === outletId && r.status !== 'Cancelled' && num(r.outstanding_amount) > 0)
  const sup = suppliers.filter((r) => r.outlet_id === outletId)
  const latestEnd = sup.map((r) => r.window_end).sort().pop()
  const cur = sup.filter((r) => r.window_end === latestEnd)
  return {
    invoiceOutstanding: open.reduce((t, r) => t + num(r.outstanding_amount), 0),
    invoicesOpen: open.length,
    oldestOpen: open.map((r) => r.invoice_date).sort()[0] ?? null,
    topVendors: cur.map((r) => ({ vendor: r.vendor_name, pending: num(r.pending_amount) })).filter((v) => v.pending > 0).sort((a, b) => b.pending - a.pending).slice(0, 5),
    vendorTotal: cur.reduce((t, r) => t + num(r.pending_amount), 0),
    vendorWindow: latestEnd ? `${cur[0]?.window_start} to ${latestEnd}` : null,
  }
}

export interface DayEndGap { date: string; reported: number; sheet: number; diffPct: number }

/** Compare Petpooja day-end reported totals with finance total sales. Only days where both exist. */
export function dayEndGaps(dayEnd: SheetRow[], days: FinanceDay[], outletId: string): { compared: number; gaps: DayEndGap[]; blank: number } {
  const rows = dayEnd.filter((r) => r.outlet_id === outletId)
  const byDate = new Map(days.filter((d) => d.outletId === outletId).map((d) => [d.date, d]))
  let compared = 0
  let blank = 0
  const gaps: DayEndGap[] = []
  for (const r of rows) {
    if (!hasNum(r.reported_total)) { blank++; continue }
    const f = byDate.get(r.created_date)
    if (!f || f.partial) continue
    compared++
    const rep = num(r.reported_total)
    const diffPct = f.totalSales > 0 ? ((rep - f.totalSales) / f.totalSales) * 100 : 0
    if (Math.abs(diffPct) >= 1) gaps.push({ date: r.created_date, reported: rep, sheet: f.totalSales, diffPct })
  }
  return { compared, blank, gaps: gaps.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5) }
}

export function recordedExpenses(cats: SheetRow[], outletId: string): { category: string; amount: number }[] {
  const m = new Map<string, number>()
  for (const r of cats) if (r.outlet_id === outletId && num(r.amount) !== 0) m.set(r.category, (m.get(r.category) ?? 0) + num(r.amount))
  return [...m.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export function expenseWindow(cats: SheetRow[], outletId: string): string | null {
  const rs = cats.filter((r) => r.outlet_id === outletId)
  if (!rs.length) return null
  return `${rs.map((r) => r.window_start).sort()[0]} to ${rs.map((r) => r.window_end).sort().pop()}`
}

export function bankWithdrawals(cashCats: SheetRow[], outletId: string): number {
  return cashCats.filter((r) => r.outlet_id === outletId && r.movement_type === 'withdrawal').reduce((t, r) => t + num(r.amount), 0)
}

/* ───────────── stock ───────────── */

export interface StockView {
  date: string
  value: number
  items: number
  verified: number
  byCategory: Slice[]
  top: { name: string; qty: string; value: number }[]
}

export function stockView(stock: SheetRow[], outletId: string): StockView | null {
  const rs = stock.filter((r) => r.outlet_id === outletId)
  const date = rs.map((r) => r.snapshot_date).sort().pop()
  if (!date) return null
  const cur = rs.filter((r) => r.snapshot_date === date)
  const cat = new Map<string, number>()
  for (const r of cur) cat.set(r.category || 'Uncategorised', (cat.get(r.category || 'Uncategorised') ?? 0) + num(r.stock_value))
  return {
    date,
    value: cur.reduce((t, r) => t + num(r.stock_value), 0),
    items: cur.length,
    verified: cur.filter((r) => r.is_verified_physical_count === 'TRUE').length,
    byCategory: slices(cat, 6),
    top: cur.map((r) => ({ name: r.raw_material, qty: r.display_quantity, value: num(r.stock_value) })).sort((a, b) => b.value - a.value).slice(0, 6),
  }
}

/* ───────────── google ratings ───────────── */

export const RATING_LISTINGS: Record<string, string[]> = {
  basque: ['Basque'],
  kampai: ['Kampai Aerocity'],
  elan: ['Embassy Elan Epic'],
  vasantkunj: ['Embassy Promenade Mall'],
  embassyC: ['Embassy Catering Udyog Vihar'],
}
/** Locations taken off the dashboard: their sheet rows are dropped as soon as they are read. */
export const REMOVED_LOCATIONS = /dlf\s*promenade/i
export const isRemovedRow = (r: SheetRow) => [r.business, r.listing, r.location].some((v) => REMOVED_LOCATIONS.test(v ?? ''))

export const REVIEW_BUSINESS: Record<string, string | undefined> = { basque: 'Basque', kampai: 'Kampai', embassyC: undefined }

export interface RatingView { listing: string; latest: number; count: number; date: string; first: number; firstDate: string; weekAgo: number | null; countWeekAgo: number | null; series: number[] }

export function ratingViews(ratings: SheetRow[], company: string): RatingView[] {
  return (RATING_LISTINGS[company] ?? []).flatMap((listing) => {
    const rs = ratings.filter((r) => r.business === listing && hasNum(r.avg_rating)).sort((a, b) => a.date_ist.localeCompare(b.date_ist))
    if (!rs.length) return []
    const last = rs[rs.length - 1]
    const target = new Date(Date.parse(last.date_ist) - 7 * 864e5).toISOString().slice(0, 10)
    const wk = [...rs].reverse().find((r) => r.date_ist <= target)
    return [{
      listing, latest: num(last.avg_rating), count: num(last.total_review_count), date: last.date_ist,
      first: num(rs[0].avg_rating), firstDate: rs[0].date_ist,
      weekAgo: wk ? num(wk.avg_rating) : null, countWeekAgo: wk ? num(wk.total_review_count) : null,
      series: rs.map((r) => num(r.avg_rating)),
    }]
  })
}

/* ───────────── targets and pacing ───────────── */

export interface Pacing {
  month: string
  target: number
  mtd: number
  daysObserved: number
  daysInMonth: number
  runRate: number | null
  paceTargetToDate: number
  vsPacePct: number | null
  partialDays: number
}

export function pacing(targets: SheetRow[], days: FinanceDay[], outletId: string, today: string): Pacing | null {
  const month = today.slice(0, 7)
  // Rows are append-only, so the newest set_at for the month wins and older rows stay as history.
  const t = targets
    .filter((r) => r.outlet_id === outletId && r.month === month && num(r.target_net_sales) > 0)
    .sort((a, b) => (b.set_at ?? '').localeCompare(a.set_at ?? ''))[0]
  if (!t) return null
  const d = days.filter((x) => x.outletId === outletId && x.date.startsWith(month) && x.date <= today)
  const target = num(t.target_net_sales)
  const mtd = d.reduce((s, x) => s + x.netSales, 0)
  const [y, m] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const elapsed = Number(today.slice(8, 10))
  const paceTargetToDate = (target * elapsed) / daysInMonth
  return {
    month, target, mtd, daysObserved: d.length, daysInMonth,
    runRate: d.length ? (mtd / d.length) * daysInMonth : null,
    paceTargetToDate,
    vsPacePct: paceTargetToDate > 0 ? ((mtd - paceTargetToDate) / paceTargetToDate) * 100 : null,
    partialDays: d.filter((x) => x.partial).length,
  }
}

/* ───────────── alerts ───────────── */

export type Severity = 'info' | 'warn'
export interface Alert { key: string; severity: Severity; text: string }
export interface Threshold { key: string; value: number }

export const THRESHOLD_KEYS: { key: string; label: string; unit: string }[] = [
  { key: 'sales_drop_pct', label: 'Sales drop vs same weekday average', unit: '%' },
  { key: 'min_google_rating', label: 'Lowest acceptable Google rating', unit: 'stars' },
  { key: 'max_absent_pct', label: 'Highest acceptable staff absence', unit: '%' },
  { key: 'min_service_completion_pct', label: 'Lowest service report completion', unit: '%' },
  { key: 'max_purchase_pct', label: 'Highest purchases as % of net sales', unit: '%' },
  { key: 'max_open_payables', label: 'Highest open supplier payables', unit: 'INR' },
  { key: 'max_cost_per_lead', label: 'Highest cost per lead this month', unit: 'INR' },
  { key: 'max_missed_reports_7d', label: 'Most missed service reports in 7 days', unit: 'reports' },
  { key: 'max_empty_event_nights_7d', label: 'Most event-free nights in the next 7', unit: 'nights' },
]

export function parseThresholds(rows: SheetRow[]): Record<string, number> {
  const o: Record<string, number> = {}
  for (const r of rows) if (hasNum(r.value) && THRESHOLD_KEYS.some((k) => k.key === r.key)) o[r.key] = num(r.value)
  return o
}

export interface AlertInput {
  outletId: string | undefined
  days: FinanceDay[]
  today: string
  thresholds: Record<string, number>
  ratings: RatingView[]
  attendance: SheetRow[]
  service: SheetRow[]
  margin: MarginResult | null
  pay: Payables | null
  financeAsOf?: string | null
  costPerLead?: number | null
  missedReports?: number | null
  emptyNights?: number | null
}

const dow = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay()

export function buildAlerts(i: AlertInput): Alert[] {
  const out: Alert[] = []
  const t = i.thresholds
  // Data health: always on, no threshold needed.
  if (i.outletId) {
    const mine = i.days.filter((d) => d.outletId === i.outletId)
    const last = mine[mine.length - 1]
    if (!last) out.push({ key: 'no-finance', severity: 'warn', text: 'No finance rows for this outlet in the sheet.' })
    else {
      const age = Math.round((Date.parse(i.today) - Date.parse(last.date)) / 864e5)
      if (age > 1) out.push({ key: 'stale-finance', severity: 'warn', text: `Sales data ends ${last.date}, ${age} days ago.` })
      const recentPartial = mine.filter((d) => d.partial && d.date >= new Date(Date.parse(i.today) - 14 * 864e5).toISOString().slice(0, 10)).length
      if (recentPartial) out.push({ key: 'partial', severity: 'info', text: `${recentPartial} of the last 14 days are flagged partial, so sales are understated on them.` })
    }
    if (i.margin && Math.round((Date.parse(i.today) - Date.parse(i.margin.end)) / 864e5) > 7)
      out.push({ key: 'stale-purchases', severity: 'info', text: `Purchase data ends ${i.margin.end}, so margin after purchases is not current.` })
  }
  // Sales drop: latest complete day vs average of same weekday over the previous 4 weeks.
  if (i.outletId && t.sales_drop_pct != null) {
    const complete = i.days.filter((d) => d.outletId === i.outletId && !d.partial && d.date <= i.today)
    const latest = complete[complete.length - 1]
    if (latest && Date.parse(i.today) - Date.parse(latest.date) <= 3 * 864e5) {
      const same = complete.filter((d) => d.date < latest.date && dow(d.date) === dow(latest.date)).slice(-4)
      if (same.length >= 3) {
        const avg = same.reduce((s, d) => s + d.netSales, 0) / same.length
        const drop = avg > 0 ? ((avg - latest.netSales) / avg) * 100 : 0
        if (drop >= t.sales_drop_pct) out.push({ key: 'sales-drop', severity: 'warn', text: `Net sales on ${latest.date} were ${drop.toFixed(0)}% below the average of the last ${same.length} same weekdays.` })
      }
    }
  }
  if (t.min_google_rating != null)
    for (const r of i.ratings) if (r.latest < t.min_google_rating) out.push({ key: `rating-${r.listing}`, severity: 'warn', text: `${r.listing} Google rating is ${r.latest.toFixed(1)}, under the set limit of ${t.min_google_rating}.` })
  if (t.max_absent_pct != null && i.attendance.length) {
    const date = i.attendance.map((r) => r.date_ist).sort().pop()
    const rows = i.attendance.filter((r) => r.date_ist === date)
    const tot = rows.reduce((s, r) => s + num(r.staff_total), 0)
    const ab = rows.reduce((s, r) => s + num(r.absent), 0)
    if (tot > 0 && (100 * ab) / tot >= t.max_absent_pct) out.push({ key: 'absent', severity: 'warn', text: `${ab} of ${tot} staff absent on ${date}.` })
  }
  if (t.min_service_completion_pct != null && i.service.length) {
    const date = i.service.map((r) => r.date_ist).sort().pop()
    const rows = i.service.filter((r) => r.date_ist === date)
    const sched = rows.reduce((s, r) => s + num(r.reports_scheduled), 0)
    const sub = rows.reduce((s, r) => s + num(r.submitted), 0)
    const awaiting = rows.reduce((s, r) => s + num(r.awaiting), 0)
    // Only a report that is due can be missing. "3 awaiting" is not a completion failure.
    const due = Math.max(0, sched - awaiting)
    // No due report, no failure: a day where everything is still awaiting cannot be behind.
    if (due > 0 && sub < due && (100 * sub) / due < t.min_service_completion_pct) out.push({ key: 'service', severity: 'warn', text: `Only ${sub} of ${due} due service reports done on ${date}; ${awaiting} still awaiting.` })
  }
  if (t.max_purchase_pct != null && i.margin?.purchasePct != null && i.margin.coverageOk && i.margin.purchasePct > t.max_purchase_pct)
    out.push({ key: 'purchase-pct', severity: 'warn', text: `Purchases are ${i.margin.purchasePct.toFixed(0)}% of net sales (${i.margin.start} to ${i.margin.end}).` })
  if (t.max_open_payables != null && i.pay && i.pay.invoiceOutstanding > t.max_open_payables)
    out.push({ key: 'payables', severity: 'warn', text: `Open supplier payables are above the set limit.` })
  if (t.max_cost_per_lead != null && i.costPerLead != null && i.costPerLead > t.max_cost_per_lead)
    out.push({ key: 'cpl', severity: 'warn', text: `Cost per lead this month is ₹${Math.round(i.costPerLead).toLocaleString('en-IN')}, over the set limit.` })
  if (t.max_missed_reports_7d != null && i.missedReports != null && i.missedReports > t.max_missed_reports_7d)
    out.push({ key: 'missed-reports', severity: 'warn', text: `${i.missedReports} service reports missed in the last 7 days.` })
  if (t.max_empty_event_nights_7d != null && i.emptyNights != null && i.emptyNights > t.max_empty_event_nights_7d)
    out.push({ key: 'empty-nights', severity: 'warn', text: `${i.emptyNights} of the next 7 nights have no event.` })
  return out
}
