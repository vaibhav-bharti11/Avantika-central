import type { CompanyId } from '../data/types'
import type { DateRange } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { istToday, outletFor, summarize } from '../data/sheet'
import { pacing, ratingViews } from '../data/founder'
import { outletAlerts } from '../data/outletAlerts'
import { IDS_UNCONFIRMED, OUTLET_LIST, businessDate, dayCount, inr, isEmbassyRestaurant, lastDays, numbersCollected, personDays, shortDate, splitNote } from '../data/feeds'
import type { OutletKey } from '../data/feeds'
import { Delta, Kpi, PANEL } from './Tiles'
import { useCentralNumbers } from '../hooks/useCentralNumbers'
import { AreaChart, Ring } from './visuals'
import { LABEL, SERIF } from './ui'

const rating = (rs: { latest: number; count: number }[]) => {
  const n = rs.reduce((t, r) => t + r.count, 0)
  return n ? { value: rs.reduce((t, r) => t + r.latest * r.count, 0) / n, count: n } : null
}

/** The first screen of a restaurant: revenue, where it came from, and the five numbers beside it. */
export function BrandOpening({ companyId, dates, when }: { companyId: CompanyId; dates: DateRange; when: string }) {
  const { days, sys, loading } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  const today = istToday()
  const biz = businessDate()
  const outlet = outletFor(companyId)!
  const key = companyId as Exclude<OutletKey, 'embassy'>
  const { start, end } = dates

  const byDate = new Map(days.filter((d) => d.outletId === outlet).map((d) => [d.date, d]))
  const sum = summarize(days, outlet, dates, today)
  const span = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1
  const trend = lastDays(end, when.endsWith('month') ? span : Math.max(14, span))

  const pace = pacing(founder.targets, days, outlet, today)
  const target = pace?.target ?? 0
  const done = pace?.mtd ?? 0
  const due = pace?.paceTargetToDate ?? 0

  const mine = rating(ratingViews(founder.ratings, companyId))
  const centralNumbers = useCentralNumbers(start, end)
  const numbers = centralNumbers[key] ?? numbersCollected(feeds.leads.rows, start, end, key)
  const people = personDays(feeds.attendance.rows, feeds.roster.rows, biz)
  const latest = (k: OutletKey) => [...lastDays(biz, 7)].reverse().map((d) => dayCount(k, d, people, sys.SysAttendanceDaily ?? [])).find(Boolean)
  const staff = latest(key)
  const unsplit = !staff && isEmbassyRestaurant(companyId) && latest('embassy')
  const flags = outletAlerts(companyId, { founder, days, sys, today, spend: feeds.spend.rows, leads: feeds.leads.rows, events: feeds.events.rows, service: feeds.reports.rows }).filter((a) => a.severity === 'warn')

  if (loading) return <p className="text-sm text-[var(--ink-soft)]">Reading the sheet…</p>

  return (
    <div className="space-y-4">
      {isEmbassyRestaurant(companyId) && IDS_UNCONFIRMED && <p className="text-[11px] text-[var(--crimson)]">To confirm: this page reads till {outlet}. Check that it is {OUTLET_LIST.find((o) => o.key === companyId)!.label}.</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${PANEL} ac-hero p-6 lg:col-span-2`}>
          <p className={LABEL}>Net sales {when}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <p className={`${SERIF} text-5xl font-bold tabular-nums text-[var(--ink)] sm:text-6xl`}>{inr(sum.netSales)}</p>
            <Delta pct={sum.growthPct} />
          </div>
          <p className="mt-1 text-[11px] text-[var(--ink-soft)]">Before tax{sum.partialDays ? ', partial days included' : ''}</p>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <div className="min-w-0 flex-1 basis-72">
              <AreaChart label="Net sales per day" points={trend.map((d) => ({ x: shortDate(d), y: byDate.get(d)?.netSales ?? null }))} format={inr} />
            </div>
            {target > 0 && (
              <div className="flex items-center gap-3">
                <Ring value={(100 * done) / target} label="Month target reached" size={104} />
                <span className="text-xs text-[var(--ink-soft)]">
                  <span className="block font-semibold text-[var(--ink)]">of {inr(target)}</span>
                  <span className={done >= due ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'}>{done >= due ? 'Ahead of' : 'Behind'} pace by {inr(Math.abs(done - due))}</span>
                </span>
              </div>
            )}
          </div>
        </section>

        <section className={`${PANEL} p-5`}>
          <div className="flex items-baseline justify-between">
            <h3 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>Needs you</h3>
            <span className={`${SERIF} text-2xl font-bold ${flags.length ? 'text-[var(--crimson)]' : 'text-[var(--sage)]'}`}>{flags.length}</span>
          </div>
          <ul className="mt-3 space-y-2">
            {flags.slice(0, 4).map((a) => (
              <li key={a.key} className="flex gap-3 rounded-2xl bg-[var(--bg-soft)] px-3 py-2 text-xs text-[var(--ink)]">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--crimson)]" />{a.text}
              </li>
            ))}
            {!flags.length && <li className="text-xs text-[var(--ink-soft)]">Nothing flagged on the checks that can run.</li>}
          </ul>
        </section>
      </div>

      {unsplit && <p className="text-[11px] text-[var(--crimson)]">Staff present: {splitNote('GeoAttend')}</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi label="Customer info collected" value={numbers === null ? null : numbers.toLocaleString('en-IN')} note={sum.orders === null ? `No bills, ${when}` : `for ${sum.orders.toLocaleString('en-IN')} bills, ${when}`} />
        <Kpi label="Orders" value={sum.orders === null ? null : sum.orders.toLocaleString('en-IN')} note={when} />
        <Kpi label="Average order" value={sum.avgOrderValue === null ? null : inr(sum.avgOrderValue)} note="Net, per order" />
        <Kpi label="Guest rating" value={mine ? `${mine.value.toFixed(1)} ★` : null} note={mine ? `${mine.count.toLocaleString('en-IN')} Google reviews` : ''} />
        <Kpi label="Staff present" value={staff ? (staff.total == null ? `${staff.present} present` : `${staff.present}/${staff.total}`) : null} note="Latest day each outlet reported" />
      </div>
    </div>
  )
}
