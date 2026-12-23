import { useState } from 'react'
import { useSheet } from '../../context/SheetContext'
import { RESTAURANTS, datesBetween, namesWith, outletKey, personDays, rangeCounts, shortDate } from '../../data/feeds'
import { heading } from '../../data/topRange'
import { Card, FeedDown, Table, feedDown, NoData } from '../ui'
import { Ring } from '../visuals'
import { StaffAreas } from '../StaffAreas'
import { ViewToggle } from '../ViewToggle'
import type { ViewMode } from '../ViewToggle'
import type { TabProps } from './GroupTab'


export function AttendanceTab({ feeds, outlet, today, range }: TabProps) {
  const { sys } = useSheet()
  const [view, setView] = useState<ViewMode>('grid')
  const outlets = RESTAURANTS.filter((o) => outlet === 'all' || o.key === outlet)
  const people = personDays(feeds.attendance.rows, feeds.roster.rows, today)
  const counts = sys.SysAttendanceDaily ?? []
  const dates = datesBetween(range.start, range.end)
  const oneDay = dates.length === 1
  const inRange = people.filter((p) => p.date >= range.start && p.date <= range.end)
  const mine = inRange.filter((p) => outlet === 'all' || p.outlet === outlet)
  const absent = mine.filter((p) => p.absent)
  const rosterRows = feeds.roster.rows.filter((r) => (outlet === 'all' || outletKey(r.outlet_id) === outlet) && (r.date ?? '') >= range.start && (r.date ?? '') <= range.end).length

  const rows = outlets.map((o) => {
    const d = rangeCounts(o.key, dates, people, counts)
    return { o, d, cells: [d ? d.present : '—', d?.absent ?? '—', d?.late ?? '—', d?.pct == null ? '—' : `${Math.round(d.pct)}%`] }
  })

  return (
    <>
      <Card
        title={heading(range.when)}
        sub={oneDay ? `Business date ${shortDate(range.end)}.` : `${shortDate(range.start)} to ${shortDate(range.end)}. Total staff is the headcount; present, late and absent count shifts.`}
        right={<ViewToggle viewMode={view} setViewMode={setView} />}
        source="geo"
      >
        {view === 'grid' ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map(({ o, d }) => (
              <div key={o.key} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
                <p className="font-semibold text-[var(--ink)]">{o.label}</p>
                {d ? (
                  <>
                    <div className="mt-2 flex items-center gap-3">
                      <Ring value={d.pct} label={`${o.label} attendance`} />
                      <div>
                        <p className="text-[var(--ink)]">{d.present} present</p>
                        {/* Built from the day itself, not from the display cells: an open day has a
                            null absent, and a null is not the dash the cells carry for "no value". */}
                        <p>{[d.absent === null ? null : `${d.absent} absent`, d.late === null ? null : `${d.late} late`].filter(Boolean).join(' · ') || '—'}</p>
                        <p className="text-[10px]">{oneDay ? (d.fromNames && feeds.roster.rows.length ? 'Against roster' : 'Against staff total') : `${d.days} of ${dates.length} days reported`}</p>
                      </div>
                    </div>
                    <div className="mt-3"><StaffAreas people={inRange.filter((p) => p.outlet === o.key)} /></div>
                  </>
                ) : <NoData />}
              </div>
            ))}
          </div>
        ) : (
          <>
            <Table head={['Outlet', 'Present', 'Absent', 'Late', 'Attendance']} rows={rows.map(({ o, cells }) => [o.label, ...cells])} />
          </>
        )}
      </Card>

      <Card title={`Absent ${range.when}`} sub="Marked absent, or on the roster with no clock-in." gap={feedDown(feeds.attendance)} source="geo">
        {/* The roster is read here, so the old "roster not connected" banner is only true when the roster
            feed really has no rows for this outlet and window. */}
        {!absent.length && mine.length && !rosterRows ? (
          <FeedDown label="Roster not connected">Who is absent comes from the attendance app&rsquo;s roster, which is not reaching this dashboard yet, so only the people who clocked in can be named.</FeedDown>
        ) : null}
        {!absent.length && mine.length && rosterRows ? (
          <p className="text-xs text-[var(--ink-soft)]">No absence is marked in {range.when}, and every rostered shift has a clock-in.</p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2">
          {outlets.filter((o) => absent.some((p) => p.outlet === o.key)).map((o) => (
            <div key={o.key} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3 text-xs text-[var(--ink-soft)]">
              <p className="font-semibold text-[var(--ink)]">{o.label}</p>
              <p className="mt-1">{namesWith(absent.filter((p) => p.outlet === o.key), 'absent').join(', ')}</p>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}
