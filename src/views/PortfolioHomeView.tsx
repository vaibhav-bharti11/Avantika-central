import { useState } from 'react'
import type { CompanyId } from '../data/types'
import type { Topic } from '../components/InsightModal'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { useBrandHealth } from '../hooks/useBrandHealth'
import { istToday, rangeFor, summarize } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { RangePicker, rangeLabel } from '../components/RangePicker'
import { pacing, ratingViews } from '../data/founder'
import { outletAlerts } from '../data/outletAlerts'
import { OUTLET_LIST, RESTAURANTS, businessDate, dayCount, forOutlet, inr, isEmbassyRestaurant, lastDays, numbersCollected, personDays, shortDate, stages } from '../data/feeds'
import { Delta, Kpi, LIFT, PANEL, Photo } from '../components/Tiles'
import { useCentralNumbers } from '../hooks/useCentralNumbers'
import { AreaChart, Ring } from '../components/visuals'
import { LABEL, SERIF } from '../components/ui'

const TILLS = OUTLET_LIST.filter((o) => o.financeId) as ((typeof OUTLET_LIST)[number] & { financeId: string })[]

export function PortfolioHomeView({ onSelectCompany, onOpenTopic }: { onSelectCompany: (id: CompanyId) => void; onOpenTopic: (t: Topic) => void }) {
  const [choice, setChoice] = useState<RangeChoice>({ preset: 'today' })
  const { days, sys, loading } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  const health = useBrandHealth('all')
  const today = istToday()
  const biz = businessDate()
  const month = biz.slice(0, 7)

  const range = rangeFor(choice, today)
  const { start, end } = range
  const when = rangeLabel(choice)
  const span = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1
  const group = summarize(days, undefined, range, today)
  const trend = lastDays(end, choice.preset === 'this_month' || span >= 14 ? span : 14)
  const netOn = (d: string, outletId?: string) => {
    const rows = days.filter((x) => x.date === d && (!outletId || x.outletId === outletId))
    return rows.length ? rows.reduce((t, x) => t + x.netSales, 0) : null
  }
  const brandIds: string[] = TILLS.map((s) => s.financeId)
  const others = new Set(days.filter((d) => !brandIds.includes(d.outletId)).map((d) => d.outletId)).size

  const paces = TILLS.map((s) => pacing(founder.targets, days, s.financeId, today)).filter((p) => p !== null)
  const target = paces.reduce((t, p) => t + p.target, 0)
  const done = paces.reduce((t, p) => t + p.mtd, 0)
  const due = paces.reduce((t, p) => t + p.paceTargetToDate, 0)

  const people = personDays(feeds.attendance.rows, feeds.roster.rows, biz)
  const counts = sys.SysAttendanceDaily ?? []
  const attendance = (key: (typeof RESTAURANTS)[number]['key'] | 'embassy') => [...lastDays(biz, 7)].reverse().map((d) => dayCount(key, d, people, counts)).find(Boolean) ?? null
  const staff = [...RESTAURANTS.map((o) => attendance(o.key)), ...(attendance('elan') || attendance('vasantkunj') ? [] : [attendance('embassy')])].filter((d) => d !== null)
  const leads = feeds.leads.rows
  const enquiries = forOutlet(leads, 'embassyC')

  const flags = OUTLET_LIST.flatMap((o) =>
    outletAlerts(o.key, { founder, days, sys, today, spend: feeds.spend.rows, leads, events: feeds.events.rows, service: feeds.reports.rows })
      .filter((a) => a.severity === 'warn')
      .map((a) => ({ ...a, o })),
  )

  // Numbers collected in the range, from the walk-in app through the central table.
  const centralNumbers = useCentralNumbers(start, end)
  // Restaurants only, so it can be read against their bills.
  const guestInfo = RESTAURANTS.map((o) => centralNumbers[o.key] ?? numbersCollected(leads, start, end, o.key))
  const collected = guestInfo.some((v) => v !== null) ? guestInfo.reduce<number>((t, v) => t + (v ?? 0), 0) : null

  if (loading) return <p className="mx-auto max-w-7xl px-6 py-16 text-sm text-[var(--ink-soft)]">Reading the sheet…</p>

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 pb-4 sm:px-6 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* The one number that matters, with its shape. */}
        <section className={`${PANEL} ac-hero p-6 lg:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={LABEL}>Net sales {when}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className={`${SERIF} text-5xl font-bold tabular-nums text-[var(--ink)] sm:text-6xl`}>{inr(group.netSales)}</p>
                <Delta pct={group.growthPct} />
              </div>
              <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                Before tax{others ? `, includes ${others} other outlet${others > 1 ? 's' : ''}` : ''}{group.partialDays ? ', partial days included' : ''}
              </p>
            </div>
            <RangePicker value={choice} onChange={setChoice} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <div className="min-w-0 flex-1 basis-80">
              <AreaChart label="Net sales per day" points={trend.map((d) => ({ x: shortDate(d), y: netOn(d) }))} format={inr} />
            </div>
            {target > 0 && (
              <button type="button" onClick={() => onOpenTopic('finance')} className="flex items-center gap-3 text-left">
                <Ring value={(100 * done) / target} label="Month target reached" size={104} />
                <span className="text-xs text-[var(--ink-soft)]">
                  <span className="block font-semibold text-[var(--ink)]">of {inr(target)}</span>
                  <span className={done >= due ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'}>{done >= due ? 'Ahead of' : 'Behind'} pace by {inr(Math.abs(done - due))}</span>
                </span>
              </button>
            )}
          </div>
        </section>

        <section className={`${PANEL} flex flex-col p-5`}>
          <div className="flex items-baseline justify-between">
            <h2 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>Needs you</h2>
            <span className={`${SERIF} text-2xl font-bold ${flags.length ? 'text-[var(--crimson)]' : 'text-[var(--sage)]'}`}>{flags.length}</span>
          </div>
          <ul className="mt-3 flex-1 space-y-2">
            {flags.slice(0, 4).map((a) => (
              <li key={`${a.o.key}-${a.key}`}>
                <button type="button" onClick={() => onSelectCompany(a.o.key as CompanyId)} className="flex w-full gap-3 rounded-2xl bg-[var(--bg-soft)] px-3 py-2 text-left">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--crimson)]" />
                  <span className="text-xs text-[var(--ink-soft)]"><b className="block text-[var(--ink)]">{a.o.label}</b><span className="line-clamp-2">{a.text}</span></span>
                </button>
              </li>
            ))}
            {!flags.length && <li className="text-xs text-[var(--ink-soft)]">Nothing flagged on the checks that can run.</li>}
          </ul>
          {flags.length > 4 && <button type="button" onClick={() => onOpenTopic('attention')} className="mt-2 min-h-[36px] text-left text-xs font-semibold text-[var(--ink)]">See all {flags.length} →</button>}
        </section>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi label="Orders" value={group.orders === null ? null : group.orders.toLocaleString('en-IN')} note={when} onClick={() => onOpenTopic('sales')} />
        <Kpi label="Average order" value={group.avgOrderValue === null ? null : inr(group.avgOrderValue)} note="Net, per order" onClick={() => onOpenTopic('sales')} />
        <Kpi label="Staff present" value={staff.length ? (staff.some((d) => d.total == null) ? `${staff.reduce((t, d) => t + d.present, 0)} present` : `${staff.reduce((t, d) => t + d.present, 0)}/${staff.reduce((t, d) => t + (d.total ?? 0), 0)}`) : null} note="Latest day" onClick={() => onOpenTopic('attendance')} />
        <Kpi label="Brand health" value={health.publicRating === null ? null : `${health.publicRating.toFixed(1)} ★`} note={`${health.reviewCount.toLocaleString('en-IN')} Google reviews`} onClick={() => onOpenTopic('health')} />
        <Kpi label="Customer numbers collected" value={collected === null ? null : collected.toLocaleString('en-IN')} note={group.orders === null ? `Restaurants, ${when}` : `for ${group.orders.toLocaleString('en-IN')} bills, ${when}`} onClick={() => onOpenTopic('marketing')} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {TILLS.map((o) => {
          const s = summarize(days, o.financeId, range, today)
          const p = pacing(founder.targets, days, o.financeId, today)
          const ratings = ratingViews(founder.ratings, o.key)
          const n = ratings.reduce((t, r) => t + r.count, 0)
          const nums = centralNumbers[o.key] ?? numbersCollected(leads, start, end, o.key)
          return (
            <button key={o.key} type="button" onClick={() => onSelectCompany(o.key as CompanyId)} className={`${PANEL} ${LIFT} group flex flex-col items-stretch overflow-hidden text-left`}>
              <Photo brand={o.key} name={o.label.replace('Embassy ', '')}>
                {n > 0 && <span className="shrink-0 text-xs font-semibold">{(ratings.reduce((t, r) => t + r.latest * r.count, 0) / n).toFixed(1)} ★</span>}
              </Photo>
              <div className="space-y-2 p-4">
                <p className={LABEL}>{isEmbassyRestaurant(o.key) ? 'Embassy' : 'Revenue'}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{inr(s.netSales)}</span>
                  <Delta pct={s.growthPct} />
                </div>
                <p className="text-xs text-[var(--ink-soft)]"><b className="text-[var(--ink)]">{nums === null ? '—' : nums.toLocaleString('en-IN')}</b> customer numbers for {s.orders === null ? '—' : s.orders.toLocaleString('en-IN')} bills</p>
                <div>
                  <div className="h-1.5 rounded-full bg-[var(--ring-track)]">
                    {p && <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, (100 * p.mtd) / p.target)}%`, background: p.mtd >= p.paceTargetToDate ? 'var(--sage)' : 'var(--crimson)' }} />}
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{p ? `${Math.round((100 * p.mtd) / p.target)}% of month target` : 'No target set'}</p>
                </div>
              </div>
            </button>
          )
        })}
        <button type="button" onClick={() => onSelectCompany('embassyC')} className={`${PANEL} ${LIFT} group flex flex-col items-stretch overflow-hidden text-left`}>
          <Photo brand="embassyC" name="Catering" />
          <div className="space-y-2 p-4">
            <div className="flex items-baseline gap-2">
              <span className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{leads.length ? enquiries.filter((r) => (r.date ?? '').startsWith(month)).length : '—'}</span>
              <span className="text-xs text-[var(--ink-soft)]">enquiries this month</span>
            </div>
            <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--ring-track)]">
              {stages(enquiries, biz).filter((x) => x.count).map((x) => (
                <div key={x.label} title={`${x.label}: ${x.count}`} style={{ flex: x.count, background: x.label === 'Booked' ? 'var(--sage)' : x.label === 'Not Interested' ? 'var(--ink-faint)' : 'var(--gold)' }} />
              ))}
            </div>
            <p className="text-[11px] text-[var(--ink-soft)]">{enquiries.length ? `${enquiries.filter((r) => /^booked$/i.test((r.stage ?? '').trim())).length} booked of ${enquiries.length}` : '—'}</p>
          </div>
        </button>
      </div>
    </div>
  )
}
