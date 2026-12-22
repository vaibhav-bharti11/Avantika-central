import type { CompanyId } from '../../data/types'
import { useSheet } from '../../context/SheetContext'
import { useFounderData } from '../../hooks/useFounderData'
import { istToday } from '../../data/sheet'
import { outletAlerts } from '../../data/outletAlerts'
import { OUTLET_LIST, RESTAURANTS, amount, datesBetween, dayCount, forOutlet, lastDays, namesWith, outletKey, personDays, rangeCounts, reportDayState, reportsByType, shortDate } from '../../data/feeds'
import type { ReportState } from '../../data/feeds'
import { Card, Empty, LABEL, Lines, Stat, Table, feedGap, NoData } from '../ui'
import type { TabProps } from './GroupTab'

const CELL: Record<ReportState, { mark: string; cls: string }> = {
  submitted: { mark: '✓', cls: 'bg-[var(--sage-soft)] text-[var(--ink)]' },
  missed: { mark: '✕', cls: 'bg-[var(--crimson)] text-[var(--surface)]' },
  awaiting: { mark: '…', cls: 'bg-[var(--gold-soft)] text-[var(--ink)]' },
  none: { mark: '·', cls: 'bg-[var(--bg-soft)] text-[var(--ink-faint)]' },
}

export function OperationsTab({ feeds, outlet, today, range, onOpenFounderDesk }: TabProps & { onOpenFounderDesk: (id: CompanyId) => void }) {
  const { days, sys } = useSheet()
  const { data: founder, loading } = useFounderData()
  const outlets = RESTAURANTS.filter((o) => outlet === 'all' || o.key === outlet)
  const people = personDays(feeds.attendance.rows, feeds.roster.rows, today)
  const counts = sys.SysAttendanceDaily ?? []
  const dates = datesBetween(range.start, range.end)
  const oneDay = dates.length === 1
  const when = oneDay ? shortDate(range.end) : `${shortDate(range.start)} to ${shortDate(range.end)}`
  const trend = dates.length > 1 ? dates : lastDays(range.end, 14)
  const grid = dates.slice(-14)
  const attGap = feedGap(feeds.attendance)
  const scheduled = (key: string) => feeds.roster.rows.filter((r) => r.date >= range.start && r.date <= range.end && outletKey(r.outlet_id) === key).length
  const inRange = people.filter((p) => p.date >= range.start && p.date <= range.end)
  /* The portal's own counts for the newest day in range: suspicious pending, on leave, managers present. */
  const extra = (key: string, col: 'suspicious_pending' | 'on_leave' | 'managers_present') => {
    const row = counts
      .filter((r) => outletKey(r.outlet) === key && r.date_ist >= range.start && r.date_ist <= range.end)
      .sort((a, b) => a.date_ist.localeCompare(b.date_ist))
      .pop()
    return row ? amount(row[col]) : null
  }
  const types = reportsByType(feeds.reports.rows, outlet, range.start, range.end)
  // The headline counts come from the same rows as the tiles, so the card cannot disagree with itself.
  const anyType = types.some((t) => t.filled !== null)
  const typeTotal = (k: 'filled' | 'missed') => (anyType ? types.reduce((t, x) => t + (x[k] ?? 0), 0) : null)
  const typeGap = feedGap(feeds.reports)
  // A feed that could not be read has no expected count. Summing nothing into a zero asserts a fact
  // about the world that nobody established.
  const expected = types.some((t) => t.scheduled != null) ? types.reduce((t, x) => t + (x.scheduled ?? 0), 0) : null
  const managers = forOutlet(feeds.attendance.rows, outlet).filter((r) => /manager/i.test(r.role ?? '') && r.staff_name)
  const managerKeys = [...new Set(managers.map((r) => `${outletKey(r.outlet_id)}|${r.staff_name.trim()}`))]
  const alerts = outlets.flatMap((o) =>
    outletAlerts(o.key, { founder, days, sys, today: istToday(), spend: feeds.spend.rows, leads: feeds.leads.rows, events: feeds.events.rows, service: feeds.reports.rows })
      .filter((a) => a.severity === 'warn')
      .map((a) => ({ ...a, outlet: o })),
  )

  return (
    <>
      {/* Section 11: the tab starts with service reports, and the count of them leads the card. */}
      <Card title="Service reports" sub={`Filled and missed, ${when}.`} source="service">
        <p className="mb-3 text-xs text-[var(--ink-soft)]">
          {expected === null ? (
            <>Reports expected is not known for {when}: the service report app has not answered.</>
          ) : (
            <><b className="font-semibold text-[var(--ink)]">{expected}</b> reports expected in {when}</>
          )}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Stat v={typeTotal('filled')?.toLocaleString('en-IN') ?? '—'} l="Filled" />
          <Stat v={typeTotal('missed')?.toLocaleString('en-IN') ?? '—'} l="Missed" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {types.map((t) => (
            <div key={t.type} className="rounded-2xl border border-[var(--line)] px-4 py-3">
              <p className="text-sm font-semibold text-[var(--ink)]">{t.type}</p>
              <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-[var(--ink-soft)]">
                <span><b className="text-xl tabular-nums text-[var(--sage)]">{t.filled ?? '—'}</b> of {t.scheduled ?? '—'} filled</span>
                <span><b className="text-xl tabular-nums text-[var(--crimson)]">{t.missed ?? '—'}</b> missed</span>
              </p>
            </div>
          ))}
        </div>
        {(typeGap || types.every((t) => t.filled === null)) && <div className="mt-3"><NoData /></div>}

        <p className={`mt-4 ${LABEL}`}>Day by day{dates.length > grid.length ? ', last 14 days of the range' : ''}. ✓ submitted, ✕ missed, … awaiting, · no record.</p>
        <div className="mt-2 space-y-2">
          {outlets.map((o) => (
            <div key={o.key} className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-soft)]">
              <span className="w-36">{o.label}</span>
              <div className="flex flex-wrap gap-1">
                {grid.map((d) => {
                  const r = reportDayState(feeds.reports.rows, o.key, d)
                  return <span key={d} title={`${shortDate(d)}: ${r.note}`} aria-label={`${shortDate(d)} ${r.state}`} className={`flex h-5 w-5 items-center justify-center rounded ${CELL[r.state].cls}`}>{CELL[r.state].mark}</span>
                })}
              </div>
            </div>
          ))}
        </div>
        {!feeds.reports.rows.length && <div className="mt-3"><NoData /></div>}
      </Card>

      <Card title="Manpower" source="geo" sub={oneDay ? `Staff on ${when}. Half day is counted apart from present and absent; absent is the source’s own figure and stays blank until the day is closed.` : `${when}. Scheduled, present, late, half day and absent count shifts.`}>
        {outlets.map((o) => {
          const d = rangeCounts(o.key, dates, people, counts)
          const show = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString('en-IN'))
          return (
            <div key={o.key}>
              {outlets.length > 1 && <p className="mt-3 mb-1 text-xs font-semibold text-[var(--ink)]">{o.label}</p>}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-9">
                <Stat v={show(d?.staff)} l="Total" />
                {/* A shift count of zero is a real zero once the roster has answered; a roster that is
                    not connected shows a dash, because no shifts and no roster are not the same thing. */}
                <Stat v={feeds.roster.state === 'ok' ? show(scheduled(o.key)) : '—'} l="Scheduled shifts" />
                <Stat v={show(d?.present)} l="Present" />
                <Stat v={show(d?.late)} l="Late" />
                <Stat v={show(d?.halfDay)} l="Half day" />
                <Stat v={show(d?.absent)} l="Absent" />
                <Stat v={show(extra(o.key, 'suspicious_pending'))} l="Suspicious pending" />
                <Stat v={show(extra(o.key, 'on_leave'))} l="On leave" />
                <Stat v={show(extra(o.key, 'managers_present'))} l="Managers present" />
              </div>
            </div>
          )
        })}
        <p className={`mt-4 mb-1 ${LABEL}`}>Present per day</p>
        {outlets.some((o) => trend.some((d) => dayCount(o.key, d, people, counts))) ? (
          <Lines dates={trend.map(shortDate)} series={outlets.map((o) => ({ label: o.label, color: o.color, values: trend.map((d) => dayCount(o.key, d, people, counts)?.present ?? null) }))} />
        ) : <NoData />}
      </Card>

      <Card title="Present, late and absent" source="geo" sub={`Names, ${when}.`}>
        <div className="space-y-3">
          {outlets.map((o) => {
            const mine = inRange.filter((p) => p.outlet === o.key)
            const groups = [['Present', namesWith(mine, 'present')], ['Late', namesWith(mine, 'late')], ['Absent', namesWith(mine, 'absent')]] as const
            return (
              <div key={o.key} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
                <p className="font-semibold text-[var(--ink)]">{o.label}</p>
                {mine.length ? (
                  <div className="mt-2 grid gap-3 md:grid-cols-3">
                    {groups.map(([label, names]) => (
                      <div key={label}>
                        <p className={LABEL}>{label} ({names.length} {names.length === 1 ? 'person' : 'people'})</p>
                        <p className="mt-1 text-[var(--ink)]">{names.join(', ') || 'None'}</p>
                      </div>
                    ))}
                  </div>
                ) : <NoData />}
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="Managers" source="geo" sub="Last clock-in and clock-out, for anyone whose role contains “manager”." empty={attGap ?? (managerKeys.length ? undefined : 'No attendance row has a role containing “manager”.')}>
        <Table
          head={['Name', 'Outlet', 'Last clock-in', 'Last clock-out', 'Status']}
          rows={managerKeys.map((k) => {
            const [key, name] = k.split('|')
            const mine = managers.filter((r) => `${outletKey(r.outlet_id)}|${r.staff_name.trim()}` === k).sort((a, b) => b.date.localeCompare(a.date))
            const lastIn = mine.find((r) => r.clock_in)
            const lastOut = mine.find((r) => r.clock_out)
            const now = mine.find((r) => r.date === today)
            const status = !now?.clock_in ? 'not clocked today' : now.clock_out ? 'out' : 'in'
            return [
              name,
              OUTLET_LIST.find((o) => o.key === key)?.label ?? '—',
              lastIn ? `${shortDate(lastIn.date)} ${lastIn.clock_in}` : '—',
              lastOut ? `${shortDate(lastOut.date)} ${lastOut.clock_out}` : '—',
              <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.12em] ${status === 'in' ? 'bg-[var(--sage-soft)]' : status === 'out' ? 'bg-[var(--bg-soft)]' : 'bg-[var(--gold-soft)]'}`}>{status}</span>,
            ]
          })}
        />
      </Card>

      <Card title="Over Set Limits" sub="The same alerts Founder Desk raises.">
        {loading ? <Empty>Loading limits…</Empty> : alerts.length ? (
          <ul className="space-y-2">
            {alerts.map((a) => (
              <li key={`${a.outlet.key}-${a.key}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--crimson-soft)] px-4 py-2 text-xs text-[var(--ink)]">
                <span><b>{a.outlet.label}:</b> {a.text}</span>
                <button type="button" onClick={() => onOpenFounderDesk(a.outlet.key as CompanyId)} className="min-h-[40px] underline">Founder Desk →</button>
              </li>
            ))}
          </ul>
        ) : <Empty>Nothing is flagged on the checks that can run.</Empty>}
      </Card>
    </>
  )
}
