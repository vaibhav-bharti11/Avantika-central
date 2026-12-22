import { useEffect, useState } from 'react'
import type { CompanyId } from '../data/types'
import type { Topic } from '../components/InsightModal'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { ratingViews } from '../data/founder'
import { istToday, rangeFor, summarize } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { RangePicker, rangeLabel } from '../components/RangePicker'
import { pacing } from '../data/founder'
import { outletAlerts } from '../data/outletAlerts'
import { OUTLET_LIST, RESTAURANTS, businessDate, outletKey, forOutlet, inr, lastDays, numbersCollected, shortDate, stages } from '../data/feeds'
import { Delta, Kpi, LIFT, PANEL, Photo } from '../components/Tiles'
import { useCentralNumbers } from '../hooks/useCentralNumbers'
import { useLeadsCentral } from '../hooks/useLeadsCentral'
import { leadRowFor, leadValue } from '../data/leadsCentral'
import { AreaChart, Ring } from '../components/visuals'
import { LABEL, NoData, SERIF, Stat } from '../components/ui'

const TILLS = OUTLET_LIST.filter((o) => o.financeId) as ((typeof OUTLET_LIST)[number] & { financeId: string })[]

export function PortfolioHomeView({ onSelectCompany, onOpenTopic }: { onSelectCompany: (id: CompanyId) => void; onOpenTopic: (t: Topic) => void }) {
  const [choice, setChoice] = useState<RangeChoice>({ preset: 'today' })
  // The hub opens on the last business date the till has rows for, not on a today that has none yet.
  // It moves once, when the first sheet lands, and never again: a range the reader picked is theirs.
  const [autoPicked, setAutoPicked] = useState(false)
  const [typeOpen, setTypeOpen] = useState<string | null>(null)
  const { days, sys, loading } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  // One rating per restaurant, then the average of the four: weighting by listing counts made the
  // tile one restaurant's scale over five listings' reviews.
  const perRestaurant = RESTAURANTS.map((o) => {
    const rs = ratingViews(founder.ratings, o.key)
    const count = rs.reduce((t, r) => t + r.count, 0)
    return { rating: count ? rs.reduce((t, r) => t + r.latest * r.count, 0) / count : null, count }
  }).filter((x) => x.rating !== null)
  const groupRating = perRestaurant.length ? perRestaurant.reduce((t, x) => t + (x.rating as number), 0) / perRestaurant.length : null
  const groupReviews = perRestaurant.reduce((t, x) => t + x.count, 0)
  const today = istToday()
  const biz = businessDate()
  const month = biz.slice(0, 7)

  const latestDay = days.length ? days.reduce((a, d) => (d.date > a ? d.date : a), '') : ''
  useEffect(() => {
    if (autoPicked || !latestDay) return
    setAutoPicked(true)
    if (latestDay < today) setChoice({ preset: 'custom', from: latestDay, to: latestDay })
  }, [autoPicked, latestDay, today])
  const showingPastDay = choice.preset === 'custom' && !!choice.from && choice.from === choice.to && choice.from < today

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
  // Section 2: the month read as a rate, company-wide. Days left counts today as spent, so the
  // average is over the days that actually ran and the requirement is over the days that remain.
  // One date drives the whole card, the same one pacing uses, so the card and the Founder Desk cannot
  // describe two different months. The average divides by the days that actually have rows, not by the
  // calendar day: dividing a 22-day sum by the 23rd understates the projection and disagrees with the
  // run-rate on the Founder Desk.
  const monthDays = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0)).getUTCDate()
  const calendarDay = Number(today.slice(8, 10))
  const daysLeft = Math.max(0, monthDays - calendarDay)
  // Each till's own month to date over its own observed days, added up: one till with missing days
  // must not drag the company rate down.
  const perTillRate = paces.reduce((t, p) => t + (p.daysObserved > 0 ? p.mtd / p.daysObserved : 0), 0)
  const avgDaily = paces.length && perTillRate > 0 ? perTillRate : null
  const projected = avgDaily === null ? null : done + avgDaily * daysLeft
  const needed = target > 0 && daysLeft > 0 ? Math.max(0, target - done) / daysLeft : null

  const leads = feeds.leads.rows
  const enquiries = forOutlet(leads, 'embassyC')

  // Section 7: which outlets filed each report type in the dates chosen.
  const svcTypes = (['Opening', 'Closing', 'Briefing', 'Incident'] as const).map((type) => {
    const inRange = (o: (typeof TILLS)[number], re: RegExp) =>
      feeds.reports.rows.some((r) => r.report === type && re.test((r.status ?? '').trim()) && r.date >= start && r.date <= end && outletKey(r.outlet_id) === o.key)
    const filed = TILLS.filter((o) => inRange(o, /^(filled|submitted|done|yes)$/i))
    const missed = TILLS.filter((o) => inRange(o, /^(missed|no|not filled)$/i))
    const awaiting = TILLS.filter((o) => inRange(o, /^awaiting$/i))
    // An open day has not been missed: it is still waiting. Only a real miss turns a tile red, or the
    // card cries wolf every night and stops meaning anything.
    const asked = TILLS.filter((o) => feeds.reports.rows.some((r) => r.report === type && r.date >= start && r.date <= end && outletKey(r.outlet_id) === o.key)).length
    const anyRow = filed.length + missed.length + awaiting.length > 0
    const tone = !anyRow ? 'none' : filed.length === TILLS.length ? 'done' : missed.length ? 'missed' : 'waiting'
    return { type, filed: filed.length, missed: missed.length, awaiting: awaiting.length, tone, of: TILLS.length, asked, missing: TILLS.filter((o) => !filed.includes(o)) }
  })

  const flags = OUTLET_LIST.flatMap((o) =>
    outletAlerts(o.key, { founder, days, sys, today, spend: feeds.spend.rows, leads, events: feeds.events.rows, service: feeds.reports.rows })
      .filter((a) => a.severity === 'warn')
      .map((a) => ({ ...a, o })),
  )

  // Numbers collected in the range. The walk-in app's own snapshot is the source of record: its group
  // row is a distinct count for the window, where the outlet rows must never be added together. The
  // central table is the fallback while the app is not connected.
  const centralNumbers = useCentralNumbers(start, end)
  const leadsApp = useLeadsCentral(start, end)
  const fromApp = leadValue(leadRowFor(leadsApp.snapshot, 'all'), 'customer_numbers_collected')
  // Restaurants only, so it can be read against their bills.
  const guestInfo = RESTAURANTS.map((o) => centralNumbers[o.key] ?? numbersCollected(leads, start, end, o.key))
  const collected = fromApp ?? (guestInfo.some((v) => v !== null) ? guestInfo.reduce<number>((t, v) => t + (v ?? 0), 0) : null)

  if (loading) return <p className="mx-auto max-w-7xl px-6 py-16 text-sm text-[var(--ink-soft)]">Reading the sheet…</p>

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 pb-4 sm:px-6 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* The one number that matters, with its shape. */}
        <section className={`${PANEL} ac-hero min-w-0 p-6 lg:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={LABEL}>Net sales {when}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className={`${SERIF} text-5xl font-bold tabular-nums text-[var(--ink)] sm:text-6xl`}>{inr(group.netSales)}</p>
                <Delta pct={group.growthPct} />
              </div>
              <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                Before tax{others ? `, includes ${others} other outlet${others > 1 ? 's' : ''}` : ''}{group.partialDays ? ', partial days included' : ''}{showingPastDay ? '. Latest day with rows: the till has none for today yet' : ''}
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
          {target === 0 && (
            <p className="mt-4 rounded-2xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
              No target is set for {new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${today.slice(0, 7)}-01T00:00:00Z`))} for any of the four restaurants, so there is no achievement,
              projected month end or required run rate to show. The card fills when a target is set for the month.
            </p>
          )}
          {target > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <Stat v={avgDaily === null ? '—' : inr(avgDaily)} l="Average per day" note={`${paces.length} of ${TILLS.length} restaurants with a target`} />
              <Stat v={projected === null ? '—' : inr(projected)} l="Projected month end" note={`at this rate, with ${daysLeft} of ${monthDays} days left`} />
              <Stat v={needed === null ? '—' : inr(needed)} l="Needed per day" note={daysLeft ? `to reach ${inr(target)}` : 'month is over'} />
            </div>
          )}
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

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Orders" value={group.orders === null ? null : group.orders.toLocaleString('en-IN')} note={when} onClick={() => onOpenTopic('sales')} />
        {/* Section 3: APC replaces the staff present card. Net sales over guests on the bill, both sides
            from the days that carry a cover count, so a day without one cannot flatter the figure. */}
        <Kpi
          label="APC"
          value={group.apc === null ? null : inr(group.apc)}
          note={group.covers === null ? 'No cover count for these dates' : `per cover, on ${group.covers.toLocaleString('en-IN')} covers, ${when}`}
          onClick={() => onOpenTopic('sales')}
        />
        <Kpi label="Brand health" value={groupRating === null ? null : `${groupRating.toFixed(1)} ★`} note={`average across ${perRestaurant.length} restaurants · ${groupReviews.toLocaleString('en-IN')} Google reviews`} onClick={() => onOpenTopic('health')} />
        <Kpi label="Customer info collected" value={collected === null ? null : collected.toLocaleString('en-IN')} note={group.orders === null ? `Restaurants, ${when}` : `for ${group.orders.toLocaleString('en-IN')} bills, ${when}`} onClick={() => onOpenTopic('marketing')} />
      </div>

      {/* Section 7: service reports where average order used to sit. One row per type, as a fraction of
          the outlets that filed it, and the outlets that did not file are named when a type is opened. */}
      <section className={`${PANEL} p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>Service reports</h2>
          <span className="text-[11px] text-[var(--ink-soft)]">
            {feeds.reports.state === 'ok' ? (
              <><b className="font-semibold text-[var(--ink)]">{svcTypes.reduce((t, x) => t + x.filed, 0)}</b> filed of {svcTypes.reduce((t, x) => t + x.asked, 0)} the app asked for · {when} · click a type to see who did not file</>
            ) : feeds.reports.state === 'loading' ? (
              <>Reading the service report app, {when}</>
            ) : feeds.reports.state === 'error' ? (
              <>Service report app not answering, {when}</>
            ) : (
              <>No service report source, {when}</>
            )}
          </span>
        </div>
        {feeds.reports.state === 'loading' && <p className="mt-3 text-xs text-[var(--ink-soft)]">Reading the service report app…</p>}
        {(feeds.reports.state === 'error' || feeds.reports.state === 'not_configured' || feeds.reports.state === 'no_tab') && (
          <div className="mt-3">
            <NoData>
              {feeds.reports.state === 'error'
                ? 'The service report app is not answering right now, so no outlet can be called late.'
                : 'The service report app is not connected to this dashboard yet, so there is nothing to say about filed reports.'}
            </NoData>
          </div>
        )}
        <div className={`mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4 ${feeds.reports.state === 'ok' ? '' : 'hidden'}`}>
          {svcTypes.map((t) => (
            <button
              key={t.type}
              type="button"
              aria-expanded={typeOpen === t.type}
              onClick={() => setTypeOpen(typeOpen === t.type ? null : t.type)}
              className={`rounded-2xl border px-4 py-3 text-left ${typeOpen === t.type ? 'border-[var(--ink)]' : 'border-[var(--line)]'}`}
            >
              <span className={`${LABEL} block`}>{t.type}</span>
              <span className="mt-1 flex items-baseline gap-2">
                <b className={`${SERIF} text-2xl font-bold tabular-nums ${t.tone === 'done' ? 'text-[var(--sage)]' : t.tone === 'missed' ? 'text-[var(--crimson)]' : 'text-[var(--ink-soft)]'}`}>{t.filed}</b>
                <span className="text-xs text-[var(--ink-soft)]">of {t.of} outlets{t.tone === 'waiting' ? ' · awaiting' : ''}</span>
              </span>
            </button>
          ))}
        </div>
        {typeOpen && (
          <p className="mt-3 rounded-2xl bg-[var(--bg-soft)] px-4 py-2 text-xs text-[var(--ink-soft)]">
            {(() => {
              const t = svcTypes.find((x) => x.type === typeOpen)!
              if (t.tone === 'done') return `All four outlets filed ${t.type.toLowerCase()} reports in ${when}.`
              if (t.tone === 'none') return `The service app did not ask for ${t.type.toLowerCase()} reports in ${when}, so there is nothing to file.`
              if (t.tone === 'waiting') return `${t.type} reports are still marked awaiting by the service app in ${when}: ${t.missing.map((m) => m.label).join(', ')} ${t.missing.length === 1 ? 'has' : 'have'} not filed.`
              return `${t.type} missed by ${t.missing.map((m) => m.label).join(', ')} in ${when}.`
            })()}
          </p>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {TILLS.map((o) => {
          const p = pacing(founder.targets, days, o.financeId, today)
          const apc = summarize(days, o.financeId, range, today).apc
          const nums = leadValue(leadRowFor(leadsApp.snapshot, o.key), 'customer_numbers_collected') ?? centralNumbers[o.key] ?? numbersCollected(leads, start, end, o.key)
          return (
            <button key={o.key} type="button" onClick={() => onSelectCompany(o.key as CompanyId)} className={`${PANEL} ${LIFT} group flex flex-col items-stretch overflow-hidden text-left`}>
              <Photo brand={o.key} name={o.label.replace('Embassy ', '')} />
              {/* Section 17: three things only, and nothing else: APC, customer info collected, achievement. */}
              <div className="space-y-2 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{apc === null ? '—' : inr(apc)}</span>
                  <span className="text-[11px] text-[var(--ink-soft)]">APC</span>
                </div>
                <p className="text-xs text-[var(--ink-soft)]"><b className="text-[var(--ink)]">{nums === null ? '—' : nums.toLocaleString('en-IN')}</b> customer info collected</p>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{p ? `${Math.round((100 * p.mtd) / p.target)}%` : '—'}</span>
                    <span className="text-[11px] text-[var(--ink-soft)]">{p ? `of ${inr(p.target)}` : 'No target set'}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-[var(--ring-track)]">
                    {p && <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, (100 * p.mtd) / p.target)}%`, background: p.mtd >= p.paceTargetToDate ? 'var(--sage)' : 'var(--crimson)' }} />}
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{p ? `${inr(p.mtd)} achieved this month` : 'Achievement against target appears once a target is set'}</p>
                </div>
              </div>
            </button>
          )
        })}
        <button type="button" onClick={() => onSelectCompany('embassyC')} className={`${PANEL} ${LIFT} group flex flex-col items-stretch overflow-hidden text-left`}>
          <Photo brand="embassyC" name="Catering" />
          <div className="space-y-2 p-4">
            <div className="flex items-baseline gap-2">
              <span className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{enquiries.length ? enquiries.filter((r) => (r.date ?? '').startsWith(month)).length : '—'}</span>
              <span className="text-xs text-[var(--ink-soft)]">enquiries this month</span>
            </div>
            <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--ring-track)]">
              {stages(enquiries, biz).filter((x) => x.count).map((x) => (
                <div key={x.label} title={`${x.label}: ${x.count}`} style={{ flex: x.count, background: x.label === 'Booked' ? 'var(--sage)' : x.label === 'Not Interested' ? 'var(--ink-faint)' : 'var(--gold)' }} />
              ))}
            </div>
            <p className="text-[11px] text-[var(--ink-soft)]">
              {enquiries.length
                ? `${enquiries.filter((r) => /^booked$/i.test((r.stage ?? '').trim())).length} booked of ${enquiries.length}`
                : feeds.leads.state === 'ok'
                  ? 'The enquiry workbook carries no catering rows.'
                  : 'The enquiry workbook is not connected, so there are no catering enquiries to show.'}
            </p>
          </div>
        </button>
      </div>
    </div>
  )
}
