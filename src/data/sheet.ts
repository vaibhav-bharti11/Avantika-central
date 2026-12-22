import type { AccountId, CompanyId, DateRangePreset } from './types'

/** Petpooja / marketing workbook that the 4-hour refresh keeps updated. Read-only. */
export const SHEET_ID = '1ZRZZ149rOMP97IJeBgEXgcqGEHhUu1Y61zN5GSMw9oU'
export const SHEET_POLL_MS = 5 * 60 * 1000
const MARKETING_FRESH_MS = 36 * 60 * 60 * 1000

/** Verified Petpooja outlet ids per dashboard company. Embassy Catering has none. */
export function outletFor(company: CompanyId): string | undefined {
  return { basque: '150385', kampai: '457505', elan: '457511', vasantkunj: '80706', embassyC: undefined }[company]
}

export type SheetRow = Record<string, string>

export function parseCsv(text: string): SheetRow[] {
  const src = text.replace(/^\uFEFF/, '')
  if (src.trimStart().startsWith('<')) throw new Error('Expected CSV; check sheet read access')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (ch === '"') {
      if (quoted && src[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (ch === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      if (row.some(Boolean)) rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (quoted) throw new Error('Malformed CSV: unclosed quoted field')
  row.push(cell)
  if (row.some(Boolean)) rows.push(row)
  const header = rows.shift()?.map((h) => h.trim())
  if (!header?.length || new Set(header).size !== header.length) throw new Error('Invalid CSV headers')
  return rows.map((r) => {
    if (r.length !== header.length) throw new Error('CSV column count changed')
    return Object.fromEntries(header.map((h, i) => [h, r[i]]))
  })
}

const KEY_COLUMN: Record<string, string> = {
  MarketingSnapshot: 'business',
  IGProfileDaily: 'date_ist',
  IGPosts: 'post_url',
  SysWalkinDaily: 'date_ist',
  SysFeedbackDaily: 'date_ist',
  SysAttendanceDaily: 'date_ist',
  SysServiceDaily: 'date_ist',
  SysSnapshot: 'system',
  RefreshStatus: 'module',
  GoogleRatingsDaily: 'date_ist',
  GoogleReviews: 'business',
  FounderThresholds: 'key',
  ReadMe: 'topic',
  FinanceReadMe: 'topic',
  DataDictionary: 'tab',
  FinanceDictionary: 'tab',
  QA: 'check',
  SourceManifest: 'source_account',
  RefreshLog: 'run_local',
}

export class AuthRequiredError extends Error {
  constructor() {
    super('Sign in required')
  }
}

export async function fetchTab(tab: string, fetcher: typeof fetch = fetch): Promise<SheetRow[]> {
  const url = `/api/sheet?tab=${encodeURIComponent(tab)}&_=${Date.now()}`
  const res = await fetcher(url, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(30000) })
  if (res.status === 401) {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('ac-auth-required'))
    throw new AuthRequiredError()
  }
  if (!res.ok) throw new Error(`${tab}: data service returned ${res.status}`)
  if (res.headers.get('content-type')?.includes('text/html'))
    throw new Error(`${tab}: expected CSV`)
  const rows = parseCsv(await res.text())
  const key = KEY_COLUMN[tab] ?? 'outlet_id'
  if (rows.length && !(key in rows[0])) throw new Error(`${tab}: unexpected CSV schema`)
  return rows
}

/* ───────────── finance ───────────── */

export interface FinanceDay {
  outletId: string
  date: string
  netSales: number
  totalSales: number
  orders: number
  tax: number
  discount: number
  recordedExpenses: number
  partial: boolean
  /** Guests on the bill that day, from the DailyRevenue tab's pax column. Null when the day has no figure. */
  covers: number | null
}

function validDate(s: string): boolean {
  const d = new Date(s)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function parseFinance(rows: SheetRow[]): FinanceDay[] {
  const seen = new Set<string>()
  return rows
    .map((r) => {
      if (!/^\d+$/.test(r.outlet_id) || !validDate(r.business_date)) throw new Error('Invalid finance outlet/date')
      if (r.currency !== 'INR') throw new Error('Unsupported finance currency')
      const key = `${r.outlet_id}/${r.business_date}`
      if (seen.has(key)) throw new Error(`Duplicate finance outlet/day: ${key}`)
      seen.add(key)
      const num = (col: string): number => {
        const v = r[col]?.trim()
        if (!v || !Number.isFinite(Number(v))) throw new Error(`Invalid ${col} for ${key}`)
        return Number(v)
      }
      // A blank flag is what the "Growth Report 7" source writes for a day it cannot classify. Treat it as
      // a complete day: one blank cell used to throw and empty the whole tab for every outlet.
      const partialFlag = (r.is_partial_day ?? '').trim().toUpperCase()
      if (partialFlag !== '' && !['TRUE', 'FALSE', '0', '1'].includes(partialFlag))
        throw new Error(`Invalid partial-day flag for ${key}`)
      const orders = num('orders')
      if (orders < 0 || !Number.isInteger(orders)) throw new Error(`Invalid orders for ${key}`)
      return {
        outletId: r.outlet_id,
        date: r.business_date,
        netSales: num('net_sales'),
        totalSales: num('total_sales'),
        orders,
        tax: num('total_tax'),
        discount: num('discount'),
        recordedExpenses: num('recorded_expenses'),
        partial: ['TRUE', '1'].includes((r.is_partial_day ?? '').trim().toUpperCase()),
        covers: null,
      }
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.outletId.localeCompare(b.outletId))
}

/**
 * Guests on the bill per outlet and business date, from the DailyRevenue tab: its pax column is the
 * number of guests on the bills, not the number of bills. FinanceDaily carries no cover count, so the
 * two tabs are joined on outlet and date and a day without a figure stays unknown.
 */
export function parseCovers(rows: SheetRow[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const r of rows) {
    if (!/^\d+$/.test((r.outlet_id ?? '').trim()) || !validDate((r.business_date ?? '').trim())) continue
    const raw = (r.pax ?? '').trim()
    if (raw === '') continue
    const pax = Number(raw)
    if (!Number.isFinite(pax) || pax < 0 || !Number.isInteger(pax)) continue
    out.set(`${r.outlet_id.trim()}/${r.business_date.trim()}`, pax)
  }
  return out
}

/** Attaches the cover count to each finance day. A day the covers tab does not hold keeps null. */
export function withCovers(days: FinanceDay[], covers: Map<string, number>): FinanceDay[] {
  if (!covers.size) return days
  return days.map((d) => ({ ...d, covers: covers.get(`${d.outletId}/${d.date}`) ?? null }))
}

export function istToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1

export function periodFor(preset: DateRangePreset, today = istToday()) {
  let end = today
  let start: string
  let prevStart: string
  let prevEnd: string
  if (preset === 'this_month' || preset === 'prev_month') {
    const first = `${today.slice(0, 7)}-01`
    if (preset === 'prev_month') end = addDays(first, -1)
    start = `${end.slice(0, 7)}-01`
    prevEnd = addDays(start, -1)
    prevStart = `${prevEnd.slice(0, 7)}-01`
    prevEnd = addDays(prevStart, Math.min(daysBetween(start, end), daysBetween(prevStart, prevEnd)) - 1)
  } else {
    if (preset === 'yesterday') end = addDays(today, -1)
    const n = preset === 'today' || preset === 'yesterday' ? 1 : Number.parseInt(preset, 10)
    start = addDays(end, 1 - n)
    prevEnd = addDays(start, -1)
    prevStart = addDays(prevEnd, 1 - n)
  }
  return { start, end, prevStart, prevEnd }
}

export interface FinanceSummary {
  start: string
  end: string
  rows: FinanceDay[]
  netSales: number | null
  totalSales: number | null
  orders: number | null
  tax: number | null
  discount: number | null
  recordedExpenses: number | null
  chargesAndRounding: number | null
  avgOrderValue: number | null
  /** Guests on the bill, over the days in range that carry a cover count. */
  covers: number | null
  /** Net sales over exactly those same days, so APC is one set of rows over another. */
  coveredNet: number | null
  coveredDays: number
  /** Net sales per guest on the bill. Null where there is no cover count, or it is zero. */
  apc: number | null
  observedDays: number
  expectedDays: number
  partialDays: number
  complete: boolean
  growthPct: number | null
}

export type DateRange = ReturnType<typeof periodFor>
export type RangeChoice = { preset: 'today' | 'yesterday' | '7d' | 'this_month' | 'custom'; from?: string; to?: string }

/** The dates a range choice covers, with the equal stretch before it for comparison. */
export function rangeFor(c: RangeChoice, today = istToday()): DateRange {
  if (c.preset !== 'custom') return periodFor(c.preset, today)
  const [start, end] = [c.from || addDays(today, -13), c.to || today].map((d) => (d > today ? today : d)).sort()
  const prevEnd = addDays(start, -1)
  return { start, end, prevStart: addDays(prevEnd, 1 - daysBetween(start, end)), prevEnd }
}

export function summarize(
  days: FinanceDay[],
  outletId: string | undefined,
  preset: DateRangePreset | DateRange,
  today = istToday(),
): FinanceSummary {
  const p = typeof preset === 'string' ? periodFor(preset, today) : preset
  const scoped = days.filter((d) => outletId === undefined || d.outletId === outletId)
  const cur = scoped.filter((d) => d.date >= p.start && d.date <= p.end)
  const prev = scoped.filter((d) => d.date >= p.prevStart && d.date <= p.prevEnd)
  const sum = (rows: FinanceDay[], k: keyof FinanceDay) =>
    rows.length ? rows.reduce((t, r) => t + (r[k] as number), 0) : null
  const span = daysBetween(p.start, p.end)
  const outlets = new Set(scoped.map((d) => d.outletId)).size
  const partialDays = cur.filter((d) => d.partial).length
  const complete = outlets > 0 && cur.length === span * outlets && partialDays === 0
  const prevComplete =
    prev.length === daysBetween(p.prevStart, p.prevEnd) * outlets && !prev.some((d) => d.partial)
  const total = sum(cur, 'totalSales')
  const net = sum(cur, 'netSales')
  const prevNet = sum(prev, 'netSales')
  const orders = sum(cur, 'orders')
  const tax = sum(cur, 'tax')
  // APC is net sales over guests on the bill. Only days that carry a cover count go in, on both sides
  // of the division, so a day without a figure cannot flatter the ratio.
  const covered = cur.filter((d) => d.covers !== null && d.covers > 0)
  const covers = covered.length ? covered.reduce((t, d) => t + (d.covers as number), 0) : null
  const coveredNet = covered.length ? covered.reduce((t, d) => t + d.netSales, 0) : null
  return {
    start: p.start,
    end: p.end,
    rows: cur,
    netSales: net,
    totalSales: total,
    orders,
    tax,
    discount: sum(cur, 'discount'),
    recordedExpenses: sum(cur, 'recordedExpenses'),
    chargesAndRounding: total !== null && net !== null ? total - net - (tax ?? 0) : null,
    avgOrderValue: net !== null && orders !== null && orders > 0 ? net / orders : null,
    covers,
    coveredNet,
    coveredDays: covered.length,
    apc: covers !== null && covers > 0 && coveredNet !== null ? coveredNet / covers : null,
    observedDays: new Set(cur.map((d) => d.date)).size,
    expectedDays: span,
    partialDays,
    complete,
    growthPct:
      complete && prevComplete && prevNet !== null && prevNet > 0 && net !== null
        ? ((net - prevNet) / prevNet) * 100
        : null,
  }
}

export function formatINR(v: number | null | undefined): string {
  return v == null || !Number.isFinite(v)
    ? '—'
    : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(v)
}

/**
 * How old a capture may be before it counts as stale. The finance core refreshes hourly, so an hour is
 * the tolerance for sales. Ratings refresh every four hours, so they keep their own, longer one.
 */
export const STALE_AFTER_MS = { finance: 60 * 60 * 1000, ratings: 4 * 3600 * 1000 } as const

/** The row the sheet writes on every hourly run, whether or not anything was appended. */
export const HEARTBEAT_ROW = 'Last successful hourly cycle'

export function captureLabel(status: SheetRow[], now = Date.now()): string {
  // The heartbeat first: a per-module capture time sits still whenever a module has nothing new, which
  // is not the same as the dashboard being stale. Overdue means the heartbeat itself stopped.
  const row = status.find((s) => s.module === HEARTBEAT_ROW) ?? status.find((s) => s.module === 'Finance/GST/channel/tender')
  const m = row?.last_successful_capture_local?.match(/(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/)
  const at = m ? Date.parse(`${m[1]}T${m[2]}:00+05:30`) : NaN
  if (!Number.isFinite(at) || at > now) return 'Source capture time unavailable'
  return now - at > STALE_AFTER_MS.finance ? 'Source snapshot overdue' : 'Current source snapshot'
}

/** Every tab the "source tables" viewer can open. */
export const SOURCE_TABS = [
  'FinanceDaily', 'TaxDaily', 'ChannelDaily', 'TenderDaily', 'Purchases', 'PurchaseLines', 'PurchaseInvoiceTotals',
  'ExpenseEntries', 'ExpenseCategories', 'CashMovements', 'CashCategorySummary', 'SupplierBalances', 'CurrentStock',
  'MaterialPurchases', 'MenuPrices', 'MenuStatus', 'DayEndSummary', 'Orders', 'OrderItems', 'DailyRevenue',
  'MonthlyRevenue', 'PaymentSummary', 'ItemDaily', 'ItemCatalog', 'Outlets', 'Coverage', 'FinanceCoverage',
  'PurchaseCoverage', 'FinanceQA', 'QA', 'RefreshStatus', 'RefreshLog', 'ReadMe', 'FinanceReadMe', 'DataDictionary',
  'FinanceDictionary', 'SourceManifest',
]

/* ───────────── channel and payment splits ───────────── */

export interface SplitRow {
  label: string
  amount: number
  orders?: number
}

function inRange(date: string, start: string, end: string) {
  return date >= start && date <= end
}

/** Channel split: Dine In / Zomato / Swiggy / Pick Up / Ownly. Amount rows are INR, "... Orders" rows are counts. */
export function channelSplit(rows: SheetRow[], outletId: string | undefined, start: string, end: string): SplitRow[] {
  const map = new Map<string, SplitRow>()
  for (const r of rows) {
    if ((outletId && r.outlet_id !== outletId) || !inRange(r.business_date, start, end)) continue
    const v = Number(r.value)
    if (!Number.isFinite(v)) continue
    const isOrders = r.unit === 'orders' || / Orders$/.test(r.channel_metric)
    const label = r.channel_metric.replace(/ Orders$/, '').replace(/ Other$/, '')
    const cur = map.get(label) ?? { label, amount: 0, orders: 0 }
    if (isOrders) cur.orders = (cur.orders ?? 0) + v
    else cur.amount += v
    map.set(label, cur)
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount)
}

/** Payment split by the labels Petpooja reports. Custom "Other [...]" labels are grouped as Other (aggregator / custom). */
export function tenderSplit(rows: SheetRow[], outletId: string | undefined, start: string, end: string): SplitRow[] {
  const map = new Map<string, SplitRow>()
  for (const r of rows) {
    if ((outletId && r.outlet_id !== outletId) || !inRange(r.business_date, start, end)) continue
    const v = Number(r.sales_amount)
    if (!Number.isFinite(v)) continue
    const label = r.payment_label.startsWith('Other') ? 'Other / aggregator / custom' : r.payment_label
    const cur = map.get(label) ?? { label, amount: 0 }
    cur.amount += v
    map.set(label, cur)
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount)
}

/* ───────────── marketing snapshot ───────────── */

export interface MarketingRow {
  companyId: AccountId
  instagramUsername: string
  instagramFollowers: number
  instagramPosts: number
  googleRating?: number
  googleReviewCount?: number
  refreshedAt: string
}

const MARKETING_ACCOUNTS: Record<string, { id: AccountId; handle: string }> = {
  basque: { id: 'basque', handle: 'experiencebasque' },
  kampai: { id: 'kampai', handle: 'experiencekampai' },
  embassy: { id: 'embassyR', handle: 'theembassyindia' },
  'embassy restaurant': { id: 'embassyR', handle: 'theembassyindia' },
  'embassy catering': { id: 'embassyC', handle: 'the_embassycatering' },
}

function optNum(v: unknown): number | undefined {
  if (v == null || (typeof v === 'string' && !v.trim())) return undefined
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : undefined
}

export function parseMarketing(rows: SheetRow[]): Partial<Record<AccountId, MarketingRow>> {
  if (!rows.length) throw new Error('MarketingSnapshot returned no records')
  const out: Partial<Record<AccountId, MarketingRow>> = {}
  for (const r of rows) {
    const biz = (r.business ?? '').trim().toLowerCase()
    const acct = MARKETING_ACCOUNTS[biz]
    const handle = (r.instagram_handle ?? '').trim().replace(/^@/, '').toLowerCase()
    if (!acct || handle !== acct.handle) throw new Error(`Unverified marketing account: ${biz}`)
    if (out[acct.id]) throw new Error(`Duplicate marketing account: ${biz}`)
    const int = (col: string): number => {
      const n = optNum(r[col])
      if (n === undefined || n < 0 || !Number.isInteger(n)) throw new Error(`Invalid ${col} for ${biz}`)
      return n
    }
    const m = (r.captured_at_ist ?? '').match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})(?::(\d{2}))?\s*(?:IST|Asia\/Kolkata)$/)
    const at = m ? Date.parse(`${m[1]}T${m[2]}:${m[3] || '00'}+05:30`) : NaN
    if (!m || !Number.isFinite(at)) throw new Error(`Invalid marketing capture date for ${biz}`)
    const rating = optNum(r.google_rating)
    const reviews = optNum(r.google_review_count)
    if (rating !== undefined && (rating < 0 || rating > 5)) throw new Error('Invalid Google rating')
    if (reviews !== undefined && (!Number.isInteger(reviews) || reviews < 0)) throw new Error('Invalid Google review count')
    out[acct.id] = {
      companyId: acct.id,
      instagramUsername: handle,
      instagramFollowers: int('instagram_followers'),
      instagramPosts: int('instagram_posts'),
      googleRating: rating,
      googleReviewCount: reviews,
      refreshedAt: new Date(at).toISOString(),
    }
  }
  return out
}

export function isMarketingFresh(row: Pick<MarketingRow, 'refreshedAt'>, now = Date.now()): boolean {
  const at = Date.parse(row.refreshedAt)
  return Number.isFinite(at) && now - at >= 0 && now - at <= MARKETING_FRESH_MS
}

/* ───────────── Instagram profile history and public posts ───────────── */

const ACCOUNT_TO_COMPANY: Record<string, AccountId> = {
  basque: 'basque',
  experiencebasque: 'basque',
  kampai: 'kampai',
  experiencekampai: 'kampai',
  embassy: 'embassyR',
  theembassyindia: 'embassyR',
}

export function companyForAccount(account: string | undefined): AccountId | undefined {
  return ACCOUNT_TO_COMPANY[(account ?? '').trim().replace(/^@/, '').toLowerCase()]
}

export interface ProfilePoint {
  date: string
  followers: number
  following: number
  posts: number
}

export function parseProfileDaily(rows: SheetRow[]): Partial<Record<AccountId, ProfilePoint[]>> {
  const out: Partial<Record<AccountId, Map<string, ProfilePoint>>> = {}
  for (const r of rows) {
    const c = companyForAccount(r.account)
    const followers = Number(r.followers)
    if (!c || !validDate(r.date_ist) || !Number.isFinite(followers) || r.followers === '') continue
    const m = (out[c] ??= new Map())
    m.set(r.date_ist, { date: r.date_ist, followers, following: Number(r.following) || 0, posts: Number(r.posts_count) || 0 })
  }
  const res: Partial<Record<AccountId, ProfilePoint[]>> = {}
  for (const [c, m] of Object.entries(out) as [AccountId, Map<string, ProfilePoint>][])
    res[c] = [...m.values()].sort((a, b) => a.date.localeCompare(b.date))
  return res
}

export interface PublicPost {
  company: AccountId
  url: string
  type: string
  date: string
  datePosted: boolean
  caption: string
  likes?: number
  comments?: number
  views?: number
  author: string
}

export function parsePosts(rows: SheetRow[]): PublicPost[] {
  const seen = new Set<string>()
  const out: PublicPost[] = []
  for (const r of rows) {
    const company = companyForAccount(r.account)
    const url = (r.post_url ?? '').trim()
    if (!company || !/^https:\/\/www\.instagram\.com\//.test(url) || seen.has(url)) continue
    seen.add(url)
    const m = url.match(/instagram\.com\/([^/]+)\/(?:p|reel)\//)
    const num = (v?: string) => (v && Number.isFinite(Number(v)) && v.trim() !== '' ? Number(v) : undefined)
    const date = r.posted_date_ist || (r.scraped_at ?? '').slice(0, 10)
    out.push({
      company,
      url,
      type: (r.type || 'post').split(' (')[0],
      date,
      datePosted: Boolean(r.posted_date_ist),
      caption: r.caption ?? '',
      likes: num(r.likes),
      comments: num(r.comments),
      views: num(r.reel_views),
      author: r.author_handle || m?.[1] || r.account,
    })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length
  if (n < 8) return null
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null
}
