import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogLayer } from '../hooks/useDialogLayer'
import type { CompanyId } from '../data/types'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { useCentralNumbers } from '../hooks/useCentralNumbers'
import { channelSplit, istToday, rangeFor, summarize } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { RangePicker, rangeLabel } from './RangePicker'
import { pacing } from '../data/founder'
import { useBrandHealth } from '../hooks/useBrandHealth'
import { outletAlerts } from '../data/outletAlerts'
import { OUTLET_LIST, RESTAURANTS, isEmbassyRestaurant, numbersCollected, splitNote, amount, businessDate, costPerLead, countBy, dayCount, forOutlet, inr, lastDays, missedReports, outletKey, serviceDays, personDays, shortDate, spendTotal, spendByCategory, stages } from '../data/feeds'
import type { OutletFilter } from '../data/feeds'
import { Card, Empty, Lines, Stat, Table, feedGap } from './ui'
import { CollectedCard, IncidentsCard } from './SalesInsights'
import { useKpiTargets } from '../hooks/useKpiTargets'
import { billTarget } from '../data/kpis'
import { Bars, Donut, Ring } from './visuals'
import { GlassSelect } from './GlassSelect'
import { StaffAreas } from './StaffAreas'
import type { WorkspaceTab } from '../views/CompanyWorkspace'

export const TOPICS = [
  { key: 'health', label: 'Brand Health' },
  { key: 'sales', label: 'Sales' },
  { key: 'finance', label: 'Finance' },
  { key: 'marketing', label: 'Marketing' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'people', label: 'People' },
  { key: 'operations', label: 'Operations' },
  { key: 'attention', label: 'Needs attention' },
] as const
export type Topic = (typeof TOPICS)[number]['key']
export interface Panel { topic: Topic; scope: OutletFilter }

const SCOPES: { key: OutletFilter; label: string }[] = [{ key: 'all', label: 'All company' }, ...OUTLET_LIST]
const FLOOR_ONLY: Topic[] = ['sales', 'finance', 'attendance', 'people', 'operations']
const OPENS: Record<Topic, WorkspaceTab> = { health: 'founder', sales: 'revenue', finance: 'revenue', marketing: 'marketing', attendance: 'hr', people: 'hr', operations: 'operations', attention: 'founder' }

const total = (xs: (number | null)[]) => {
  const k = xs.filter((x): x is number => x !== null)
  return k.length ? k.reduce((a, b) => a + b, 0) : null
}
const Quad = ({ children }: { children: ReactNode }) => <div className="grid gap-4 md:grid-cols-2">{children}</div>

/** Every figure the menu cards and the centre card show, for one outlet or the whole company. */
export function useTopics(scope: OutletFilter, choice: RangeChoice = { preset: 'this_month' }) {
  const { days, channels, sys, loading } = useSheet()
  const { data: founder, loading: founderLoading } = useFounderData()
  const feeds = useFeeds()
  const today = businessDate()
  const month = today.slice(0, 7)
  const inScope = <T extends { key: string }>(list: T[]) => list.filter((o) => scope === 'all' || o.key === scope)
  const outlets = inScope(OUTLET_LIST)
  const floor = inScope(RESTAURANTS)
  const till = floor.filter((o) => o.financeId) as ((typeof RESTAURANTS)[number] & { financeId: string })[]
  const catering = scope === 'embassyC'

  const { publicRating, reviewCount } = useBrandHealth(scope)

  /* the chosen dates */
  const range = rangeFor(choice, istToday())
  const { start, end } = range
  const when = rangeLabel(choice)
  const inRange = (d: string | undefined) => !!d && d >= start && d <= end
  const rangeDays = lastDays(end, Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1)
  const endMonth = end.slice(0, 7)
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${endMonth}-01T00:00:00Z`))

  /* sales and finance */
  const mine = days.filter((d) => till.some((o) => o.financeId === d.outletId))
  const trend = rangeDays.length > 1 ? rangeDays : lastDays(end, 14)
  const net = (d: string) => total(mine.filter((x) => x.date === d).map((x) => x.netSales))
  const latest = mine.length ? mine.reduce((a, b) => (b.date > a ? b.date : a), '') : null
  const dayNet = latest ? net(latest) : null
  const month_ = till.map((o) => ({ o, s: summarize(days, o.financeId, 'this_month', istToday()) }))
  const mtd = total(month_.map((x) => x.s.netSales))
  const paces = till.map((o) => ({ o, p: pacing(founder.targets, days, o.financeId!, istToday()) })).filter((x) => x.p)
  const paceNow = paces.reduce((t, x) => t + x.p!.paceTargetToDate, 0)
  const vsPace = paceNow ? Math.round((100 * (paces.reduce((t, x) => t + x.p!.mtd, 0) - paceNow)) / paceNow) : null
  const split = new Map<string, number>()
  for (const o of till) for (const r of channelSplit(channels, o.financeId, start, end)) split.set(r.label, (split.get(r.label) ?? 0) + r.amount)
  const channelRows = [...split].sort((a, b) => b[1] - a[1])
  const ranged = till.map((o) => ({ o, s: summarize(days, o.financeId, range, istToday()) }))
  const sold = total(ranged.map((x) => x.s.netSales))
  const soldBefore = total(mine.filter((x) => x.date >= range.prevStart && x.date <= range.prevEnd).map((x) => x.netSales))
  const vsBefore = sold !== null && soldBefore ? Math.round((100 * (sold - soldBefore)) / soldBefore) : null
  const targetRows = till.map((o) => ({ o, p: pacing(founder.targets, days, o.financeId, end) })).filter((x) => x.p)
  const orderCount = total(ranged.map((x) => x.s.orders))
  // APC is net sales over covers, the same arithmetic as the hub card that opens this drawer. Only
  // days that carry a cover count go in on both sides, so the ratio cannot be flattered by a day
  // without one. The bills figure stays where it belongs, as average order.
  const covers = total(ranged.map((x) => x.s.covers))
  const coveredNet = total(ranged.map((x) => x.s.coveredNet))
  const apc = coveredNet !== null && covers ? coveredNet / covers : null
  const kpi = useKpiTargets(till[0]?.financeId ?? '')
  // Customer info collected reads the walk-in app first, through the same central range the outlet
  // header uses, and only falls back to the dashboard's copy of the leads sheet when the app has no
  // figure for the window. The sheet feed is not configured on the deployed site, so reading it first
  // made this drawer show a not-connected state beside real figures.
  const central = useCentralNumbers(start, end)
  const centralMonth = useCentralNumbers(`${month}-01`, today)
  const appFigure = (key: string): number | null => (typeof central[key] === 'number' ? (central[key] as number) : null)
  const collected = ranged.map(({ o, s }) => {
    const pct = kpi.of(o.financeId).customer_info_pct
    const app = appFigure(o.key)
    return { label: o.label, got: app ?? numbersCollected(feeds.leads.rows, start, end, o.key), fromApp: app !== null, bills: s.orders, pct, target: billTarget(s.orders, pct / 100) }
  })

  /* marketing */
  const monthLeads = (typeof centralMonth[scope] === 'number' ? (centralMonth[scope] as number) : null) ?? numbersCollected(feeds.leads.rows, `${month}-01`, today, scope)
  const numbers = appFigure(scope) ?? numbersCollected(feeds.leads.rows, start, end, scope)
  const fromGuests = scope === 'all' ? total(floor.map((o) => appFigure(o.key) ?? numbersCollected(feeds.leads.rows, start, end, o.key))) : numbers
  const bills = total(ranged.map((x) => x.s.orders))
  const leads = forOutlet(feeds.leads.rows, scope).filter((r) => inRange(r.date))
  const spend = spendTotal(feeds.spend.rows, endMonth, scope)
  const cpl = costPerLead(feeds.spend.rows, feeds.leads.rows, endMonth, scope)

  /* attendance and people */
  const people = personDays(feeds.attendance.rows, feeds.roster.rows, today)
  const counts = sys.SysAttendanceDaily ?? []
  const overRange = (key: (typeof RESTAURANTS)[number]['key'] | 'embassy') => {
    const found = rangeDays.map((d) => dayCount(key, d, people, counts)).filter((d) => d !== null)
    if (!found.length) return null
    const sum = (k: 'present' | 'absent' | 'total') => found.reduce((t, d) => t + (d[k] ?? 0), 0)
    const halves = found.map((d) => d.halfDay).filter((v): v is number => v !== null)
    // An open day inside the range has no absent figure. Counting it as zero would understate the
    // range, so the sum stays null unless every day in it has one.
    const absents = found.map((d) => d.absent)
    const absent = absents.every((v): v is number => v !== null) ? absents.reduce((a, b) => a + b, 0) : null
    return { days: found.length, present: sum('present'), absent, halfDay: halves.length ? halves.reduce((a, b) => a + b, 0) : null, late: total(found.map((d) => d.late)), total: sum('total'), first: found[0].date, last: found[found.length - 1].date }
  }
  const att = floor.map((o) => ({ o, d: overRange(o.key) }))
  // Rows naming only "Embassy" count in company totals, never in one restaurant.
  const unsplit = !att.some((x) => isEmbassyRestaurant(x.o.key) && x.d) ? overRange('embassy') : null
  const shared = scope === 'all' || isEmbassyRestaurant(scope) ? unsplit : null
  const everyone = [...att.map((x) => x.d), ...(scope === 'all' ? [unsplit] : [])]
  const present = total(everyone.map((d) => d?.present ?? null))
  const onRoll = total(everyone.map((d) => d?.total ?? null))
  const latestStaff = (key: string) => {
    const rows = counts.filter((r) => outletKey(r.outlet) === key && r.date_ist <= end).sort((a, b) => a.date_ist.localeCompare(b.date_ist))
    return rows[rows.length - 1]
  }
  const staff = floor.map((o) => ({ label: o.label, n: amount(latestStaff(o.key)?.staff_total), date: latestStaff(o.key)?.date_ist }))
  if (scope === 'all' && unsplit && latestStaff('embassy')) staff.push({ label: 'Embassy (not split)', n: amount(latestStaff('embassy').staff_total), date: latestStaff('embassy').date_ist })
  const employees = total(staff.map((s) => s.n))
  const staffDate = staff.map((s) => s.date).filter(Boolean).sort()[0]

  /* operations */
  const service = serviceDays(feeds.reports.rows)
  const missed = floor.map((o) => {
    const rows = service.filter((r) => outletKey(r.outlet) === o.key && inRange(r.date_ist))
    return { o, n: rows.length ? rows.reduce((t, r) => t + (amount(r.missed) ?? 0), 0) : null }
  })
  const missedAll = total(missed.map((m) => m.n))
  const missedWeek = total(floor.map((o) => missedReports(service, o.key, today)))
  const latestDays = [...floor.map((o) => o.key), ...(scope === 'all' ? ['embassy' as const] : [])].map((k) => [...lastDays(today, 7)].reverse().map((x) => dayCount(k, x, people, counts)).find(Boolean) ?? null)
  const presentNow = total(latestDays.map((d) => d?.present ?? null))
  const rollNow = total(latestDays.map((d) => d?.total ?? null))
  const splitCard = shared ? <p className="rounded-2xl bg-[var(--crimson-soft)] px-4 py-3 text-xs text-[var(--ink)] md:col-span-2">{splitNote('GeoAttend')} Both together: {shared.total ? Math.round((100 * shared.present) / shared.total) : 0}% attendance, {when}.</p> : null

  const warnings = outlets.flatMap((o) =>
    outletAlerts(o.key, { founder, days, sys, today: istToday(), spend: feeds.spend.rows, leads: feeds.leads.rows, events: feeds.events.rows, service: feeds.reports.rows })
      .filter((a) => a.severity === 'warn')
      .map((a) => ({ ...a, o })),
  )

  /** The one number each menu card leads with. */
  const headline = (t: Topic): { value: string | null; note: string; bad?: boolean } => {
    if (catering && FLOOR_ONLY.includes(t)) return { value: null, note: 'Not part of catering' }
    switch (t) {
      case 'health': return { value: publicRating === null ? null : `${publicRating.toFixed(1)} ★`, note: publicRating === null ? 'Google ratings' : `${reviewCount.toLocaleString('en-IN')} Google reviews` }
      case 'sales': return { value: dayNet === null ? null : inr(dayNet), note: latest ? `Net sales ${shortDate(latest)}` : 'Net sales' }
      case 'finance': return { value: mtd === null ? null : inr(mtd), note: vsPace === null ? 'Net sales this month' : `Month to date, ${vsPace > 0 ? '+' : ''}${vsPace}% vs target`, bad: (vsPace ?? 0) < 0 }
      case 'marketing': return { value: monthLeads === null ? null : monthLeads.toLocaleString('en-IN'), note: 'Customer info collected this month' }
      // A missing denominator is not a number: print "18 present", never "18 / null".
      case 'attendance': return presentNow === null
        ? { value: null, note: 'Staff present, latest day' }
        : { value: rollNow === null ? `${presentNow} present` : `${presentNow} / ${rollNow}`, note: 'Staff present, latest day' }
      case 'people': return { value: employees === null ? null : String(employees), note: 'Total employees' }
      case 'operations': return { value: missedWeek === null ? null : String(missedWeek), note: 'Reports missed, 7 days', bad: !!missedWeek }
      case 'attention': return { value: String(warnings.length), note: 'Flags to act on', bad: warnings.length > 0 }
    }
  }

  const body = (t: Topic, openFounder: (id: CompanyId) => void): ReactNode => {
    if (catering && FLOOR_ONLY.includes(t)) return <Empty>Embassy Catering is the catering wing, so only enquiries, marketing and reviews apply to it. Choose Marketing above.</Empty>
    const byOutlet = scope === 'all'
    switch (t) {
      case 'health': return null // its own page
      case 'sales': return (
        <Quad>
          <Card title="Net sales" sub={`Before tax, ${when}.`} empty={sold === null ? 'No sales rows for these dates.' : undefined}>
            <Stat v={inr(sold)} l="Net sales" note={vsBefore === null ? undefined : `${vsBefore >= 0 ? '▲' : '▼'} ${Math.abs(vsBefore)}% against the days just before`} />
          </Card>
          <CollectedCard rows={collected} when={when} empty={feedGap(feeds.leads) ?? (sold === null ? 'No sales rows for these dates.' : undefined)} />
          <Card title="By channel" sub={`Including tax, ${when}.`} empty={channelRows.length ? undefined : 'No channel rows for these dates.'}>
            <Donut label="₹ lakh" slices={channelRows.map(([label, v]) => ({ label, value: Math.round(v / 1000) / 100 }))} />
          </Card>
          <Card title={byOutlet ? 'By restaurant' : 'Orders'} sub={byOutlet ? `Net sales, ${when}.` : `Orders, ${when}.`} empty={sold === null ? 'No sales for these dates.' : undefined}>
            {byOutlet
              ? <Bars rows={ranged.map((x) => ({ label: x.o.label, value: x.s.netSales }))} format={inr} />
              : null}
            <div className={`grid grid-cols-2 gap-3 ${byOutlet ? 'mt-3' : ''}`}>
              <Stat v={(orderCount ?? 0).toLocaleString('en-IN')} l="Orders" />
              <Stat v={sold !== null && orderCount ? inr(sold / orderCount) : '—'} l="Average order" note="Net sales divided by bills" />
              <Stat v={inr(apc)} l="APC" note="Net sales divided by guests on the bill" />
            </div>
          </Card>
          <div className="md:col-span-2"><IncidentsCard rows={feeds.reports.rows} outlets={floor} scope={scope} start={start} end={end} when={when} empty={feedGap(feeds.reports)} /></div>
        </Quad>
      )
      case 'finance': return (
        <Quad>
          <Card title="Against target" sub={`${monthName}, up to ${shortDate(end)}. Targets are set by month.`} empty={targetRows.length ? undefined : 'No target set for that month.'}>
            <Bars rows={targetRows.map((x) => ({ label: x.o.label, value: x.p!.mtd, before: x.p!.paceTargetToDate, color: x.p!.mtd < x.p!.paceTargetToDate ? 'var(--crimson)' : 'var(--sage)' }))} format={inr} />
            <p className="mt-2 text-[10px] text-[var(--ink-faint)]">Faint bar: where the target needs you by then.</p>
          </Card>
          <Card title="Purchases against sales" sub="What was bought against what was sold." empty="no purchases feed" />
          <Card title="Sales in range" sub={`Net sales before tax, ${when}.`}>
            <Stat v={inr(sold)} l="Net sales" />
          </Card>
        </Quad>
      )
      case 'marketing': {
        const gap = feedGap(feeds.leads) ?? (leads.length ? undefined : 'No leads for these dates.')
        return (
          <Quad>
            <Card title="Spend" sub={`${monthName}. Spend is recorded by month.`} empty={feedGap(feeds.spend) ?? (spend === null ? 'No spend rows for this selection.' : undefined)}>
              <div className="mb-3"><Stat v={inr(spend)} l="Total" /></div>
              <Bars rows={spendByCategory(feeds.spend.rows, endMonth, scope)} format={inr} />
            </Card>
            <Card title="Customer numbers and cost" sub={`Info: ${when}. Cost per lead: ${monthName}.`}>
              <div className="grid grid-cols-2 gap-3">
                <Stat v={fromGuests === null ? '—' : fromGuests.toLocaleString('en-IN')} l="Customer info collected" note={bills === null ? (catering ? 'Catering raises no bills' : 'No bills for these dates') : `for ${bills.toLocaleString('en-IN')} bills`} />
                <Stat v={inr(cpl)} l="Cost per lead" />
              </div>
            </Card>
            <Card title="Lead stages" sub={`Leads dated ${when}.`} empty={gap}>
              <Bars rows={stages(leads, today).map((s) => ({ label: s.label, value: s.count }))} />
            </Card>
            <Card title="Nature of lead" sub={`What people asked for, ${when}.`} empty={gap}>
              <Donut label="leads" slices={countBy(leads, (r) => (r.nature || '').trim() || 'Not tagged').map((r) => ({ label: r.label, value: r.count }))} />
            </Card>
          </Quad>
        )
      }
      case 'attendance': return (
        <Quad>
          {att.map(({ o, d }) => (
            <div key={o.key} className="md:col-span-2">
              <Card title={o.label} sub={d ? (d.days > 1 ? `${shortDate(d.first)} to ${shortDate(d.last)}, ${d.days} days reported` : shortDate(d.last)) : `No attendance, ${when}`} empty={d ? undefined : isEmbassyRestaurant(o.key) && unsplit ? splitNote('GeoAttend') : 'No attendance for this restaurant in these dates.'}>
                {d && (
                  <div className="flex flex-col gap-5 md:flex-row md:items-center">
                    <div className="flex items-center gap-4 md:w-72 md:shrink-0">
                      <Ring value={d.total ? (100 * d.present) / d.total : null} label={`${o.label} attendance`} size={96} />
                      {/* Four separate figures, each from the source. Absent stays blank while the day is open
                          rather than being computed as total minus present. */}
                      <p className="text-xs text-[var(--ink-soft)]">
                        {[
                          `${d.present} present`,
                          d.late === null ? null : `${d.late} late`,
                          d.halfDay === null ? null : `${d.halfDay} half day`,
                          d.absent === null ? null : `${d.absent} absent`,
                        ].filter(Boolean).join(', ')}.
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <StaffAreas people={people.filter((p) => p.outlet === o.key && inRange(p.date) && p.date <= today)} />
                      {d.days > 1 && <p className="mt-1 text-[10px] text-[var(--ink-faint)]">Total staff is the headcount. Present, late, half day and absent count shifts over these dates.</p>}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          ))}
          {splitCard}
        </Quad>
      )
      case 'people': {
        const leave = forOutlet(feeds.leaves.rows, scope).filter((l) => (l.status ?? '').trim().toLowerCase() === 'approved' && l.from_date <= end && l.to_date >= start)
        const named = forOutlet(feeds.attendance.rows, scope).filter((r) => inRange(r.date) && r.staff_name)
        const roles = countBy([...new Map(named.map((r) => [`${r.outlet_id}|${r.staff_name}`, r])).values()], (r) => r.role || 'No role')
        return (
          <Quad>
            <Card title="Total employees" sub={staffDate ? `GeoAttend staff count, as of ${shortDate(staffDate)}.` : 'GeoAttend staff count.'} empty={employees === null ? (isEmbassyRestaurant(scope) && unsplit ? splitNote('GeoAttend') : 'No staff count for this selection.') : undefined}>
              <div className="mb-3"><Stat v={String(employees)} l="Employees" /></div>
              <Bars rows={staff.map((s) => ({ label: s.label, value: s.n }))} />
            </Card>
            <Card title="Attendance" sub={`Average across ${when}.`} empty={present === null ? (isEmbassyRestaurant(scope) && unsplit ? splitNote('GeoAttend') : 'No attendance rows.') : undefined}>
              <div className="flex items-center gap-4"><Ring value={onRoll ? (100 * present!) / onRoll : null} label="Staff present" size={112} /><p className="text-xs text-[var(--ink-soft)]">Share of staff days attended.</p></div>
            </Card>
            <Card title="Roles" sub={`People with attendance, ${when}.`} empty={roles.length ? undefined : 'locked'}>
              <Bars rows={roles.map((r) => ({ label: r.label, value: r.count }))} />
            </Card>
            <Card title="Approved leave" sub={`Leave falling in ${when}.`} empty={feedGap(feeds.leaves)}>
              {leave.length ? <Table head={['Name', 'From', 'Type']} rows={leave.map((l) => [l.staff_name, shortDate(l.from_date), l.type || '—'])} /> : <Empty>No approved leave in these dates.</Empty>}
            </Card>
          </Quad>
        )
      }
      case 'operations': return (
        <Quad>
          <Card title="Service reports missed" sub={`Per restaurant, ${when}.`} empty={missedAll === null ? (isEmbassyRestaurant(scope) ? splitNote('The service report app') : 'No service report records.') : undefined}>
            <Bars rows={missed.map((m) => ({ label: m.o.label, value: m.n, color: 'var(--crimson)' }))} />
          </Card>
          <Card title="Staff on the floor" sub="Present per day." empty={att.some((x) => x.d) ? undefined : 'No attendance rows.'}>
            <Lines dates={trend.map(shortDate)} series={floor.map((o) => ({ label: o.label, color: o.color, values: trend.map((d) => dayCount(o.key, d, people, counts)?.present ?? null) }))} />
          </Card>
        </Quad>
      )
      case 'attention': return warnings.length ? (
        <ul className="space-y-2">
          {warnings.map((a) => (
            <li key={`${a.o.key}-${a.key}`}>
              <button type="button" onClick={() => openFounder(a.o.key as CompanyId)} className="min-h-[40px] w-full rounded-xl bg-[var(--crimson-soft)] px-4 py-2 text-left text-sm text-[var(--ink)]"><b>{a.o.label}:</b> {a.text}</button>
            </li>
          ))}
        </ul>
      ) : <Empty>Nothing flagged on the checks that can run.</Empty>
    }
  }

  return { headline, body, loading: loading || founderLoading }
}

export function InsightModal({ panel, onChange, onClose, go }: { panel: Panel; onChange: (p: Panel) => void; onClose: () => void; go: (tab: WorkspaceTab, company?: CompanyId) => void }) {
  const [choice, setChoice] = useState<RangeChoice>({ preset: 'this_month' })
  const { body, loading } = useTopics(panel.scope, choice)
  const panelRef = useRef<HTMLDivElement>(null)
  // The topic dialog is a dialog layer like the drawer and the shared dialog: inert background, Tab
  // trapped inside it, Escape closing only this layer, and focus back on whatever opened it.
  useDialogLayer(panelRef, onClose)

  const title = TOPICS.find((t) => t.key === panel.topic)!.label
  const company = panel.scope === 'all' ? undefined : (panel.scope as CompanyId)
  const open = (tab: WorkspaceTab, c: CompanyId) => { onClose(); go(tab, c) }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6">
      <div className="ac-backdrop absolute inset-0" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-[var(--line)] bg-[var(--bg)] shadow-2xl motion-safe:animate-[ac-pop_.2s_ease-out]">
        <div className="min-h-[280px] flex-1 overflow-y-auto">
          {/* Sticky so the frosted bar has content passing under it. */}
          <div className="sticky top-0 z-20 flex items-center gap-2 p-3">
            <div className="flex min-w-0 flex-1 gap-2">
              <GlassSelect label="Company" value={panel.scope} options={SCOPES} onChange={(scope) => onChange({ ...panel, scope })} />
              <GlassSelect label="Data" value={panel.topic} options={[...TOPICS]} onChange={(topic) => onChange({ ...panel, topic })} />
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="ac-glass h-12 w-11 shrink-0 rounded-2xl text-[var(--ink)] sm:w-12">✕</button>
          </div>
          <div className="space-y-4 px-3 pb-4">
            {panel.topic !== 'attention' && <RangePicker value={choice} onChange={setChoice} options={['today', 'this_month', '7d', 'custom']} />}
            {loading ? <Empty>Reading the sheet…</Empty> : body(panel.topic, (id) => open('founder', id))}
            <button type="button" onClick={() => open(panel.scope === 'embassyC' && panel.topic !== 'marketing' ? 'catering' : OPENS[panel.topic], company ?? 'kampai')} className="min-h-[40px] text-xs text-[var(--ink-soft)] underline">
              Open the full tab for {company ? SCOPES.find((s) => s.key === company)!.label : 'Kampai'} →
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
