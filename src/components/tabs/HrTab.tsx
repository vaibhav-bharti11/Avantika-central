import { useSheet } from '../../context/SheetContext'
import { OUTLET_LIST, RESTAURANTS, addDays, amount, consecutiveAbsences, countBy, forOutlet, inr, isDate, onApprovedLeave, outletKey, outletLabel, personDays, shiftFilled, shortDate } from '../../data/feeds'
import { Card, Empty, LABEL, Stat, Table, feedGap } from '../ui'
import { Bars } from '../visuals'
import type { TabProps } from './GroupTab'

const SEND_ATT = 'an HRAttendance tab (date, outlet_id, staff_name, role, clock_in, clock_out, status)'
const SEND_ROSTER = 'an HRRoster tab (date, outlet_id, role, shift_start, shift_end, staff_name, status)'
const SEND_LEAVE = 'an HRLeaves tab (applied_on, staff_name, outlet_id, from_date, to_date, type, status)'
const SEND_PAY = 'a monthly salary sheet per outlet as a PayrollMonthly tab (month, outlet_id, gross_pay_inr)'
const nameOf = (k: string | undefined) => OUTLET_LIST.find((o) => o.key === k)?.label ?? 'Unrecognised outlet'

export function HrTab({ feeds, outlet, today }: TabProps) {
  const { days, sys } = useSheet()
  const outlets = RESTAURANTS.filter((o) => outlet === 'all' || o.key === outlet)
  const attendance = forOutlet(feeds.attendance.rows, outlet)
  const roster = forOutlet(feeds.roster.rows, outlet)
  const leaves = forOutlet(feeds.leaves.rows, outlet)
  const people = personDays(attendance, roster, today)
  const next = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1))
  const month = today.slice(0, 7)

  // Latest role per person over the last 30 days of attendance.
  const seen = new Map<string, { role: string; date: string }>()
  for (const r of attendance.filter((x) => isDate(x.date) && x.date > addDays(today, -30) && x.staff_name)) {
    const k = `${outletKey(r.outlet_id)}|${r.staff_name.trim().toLowerCase()}`
    if (!seen.has(k) || seen.get(k)!.date < r.date) seen.set(k, { role: r.role || 'No role', date: r.date })
  }
  const headcount = outlets.map((o) => {
    const rows = (sys.SysAttendanceDaily ?? []).filter((r) => outletKey(r.outlet) === o.key).sort((a, b) => a.date_ist.localeCompare(b.date_ist))
    const last = rows[rows.length - 1]
    return [o.label, last?.staff_total || '—', last ? shortDate(last.date_ist) : '—']
  })
  const lateBy = countBy(
    people.filter((p) => p.late && p.date.startsWith(month)).map((p) => ({ k: `${p.name}|${p.outlet}` })),
    (r) => r.k,
  ).filter((r) => r.count >= 3)
  const absences = consecutiveAbsences(people)

  // Payroll is compared only with the same month's sales, and only when that month is complete.
  const payroll = forOutlet(feeds.payroll.rows, outlet).filter((r) => /^\d{4}-\d{2}/.test(r.month ?? ''))
  const payRows = outlets.map((o) => {
    const row = payroll.filter((r) => outletKey(r.outlet_id) === o.key).sort((a, b) => b.month.localeCompare(a.month))[0]
    if (!row) return [o.label, '—', '—', '—', 'no salary row']
    const m = row.month.slice(0, 7)
    const daysInMonth = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate()
    const sales = days.filter((d) => d.outletId === o.financeId && d.date.startsWith(m))
    const net = sales.reduce((t, d) => t + d.netSales, 0)
    const pay = amount(row.gross_pay_inr)
    const note = !o.financeId ? 'no finance outlet' : sales.length < daysInMonth || sales.some((d) => d.partial) ? 'sales month incomplete' : ''
    return [o.label, m, inr(pay), !note && pay !== null && net > 0 ? `${((100 * pay) / net).toFixed(1)}%` : '—', note || 'complete month']
  })

  return (
    <>
      <Card title="Headcount" sub="By outlet and role.">
        <div className="mb-4 grid gap-6 md:grid-cols-2">
          <div>
            <Stat v={headcount.some((r) => r[1] !== '—') ? String(headcount.reduce((t, r) => t + (Number(r[1]) || 0), 0)) : '—'} l="Total employees" />
          </div>
          <Bars rows={headcount.map((r) => ({ label: String(r[0]), value: Number(r[1]) || null }))} />
        </div>
        <Table head={['Outlet', 'Staff total', 'As of']} rows={headcount} />
        <p className={`mt-4 mb-1 ${LABEL}`}>By role, people with attendance in the last 30 days</p>
        {seen.size ? <Table head={['Role', 'People']} rows={countBy([...seen.values()].map((v) => ({ role: v.role })), (r) => r.role).map((r) => [r.label, r.count])} /> : <Empty>No roles yet: send {SEND_ATT}.</Empty>}
        <div className="mt-3"><Empty>Joiners and exits: send a staff list with name, outlet, role, joined_on and left_on.</Empty></div>
      </Card>

      <Card title="Roster coverage" sub="Next 7 days. A gap is a shift with no name, or marked absent." empty={feedGap(feeds.roster, SEND_ROSTER) ?? (roster.some((r) => next.includes(r.date)) ? undefined : 'No shifts in the next 7 days: send next week’s shifts in the HRRoster tab.')}>
        <Table
          head={['Day · outlet', 'Scheduled', 'Filled', 'Gaps', 'On approved leave']}
          rows={next.flatMap((d) =>
            outlets.flatMap((o) => {
              const rows = roster.filter((r) => r.date === d && outletKey(r.outlet_id) === o.key)
              if (!rows.length) return []
              const filled = rows.filter(shiftFilled).length
              const off = onApprovedLeave(leaves, d).filter((l) => outletKey(l.outlet_id) === o.key)
              return [[`${shortDate(d)} · ${o.label}`, rows.length, filled, <span className={rows.length > filled ? 'text-[var(--crimson)]' : ''}>{rows.length - filled}</span>, off.length ? off.map((l) => l.staff_name).join(', ') : '0']]
            }),
          )}
        />
      </Card>

      <Card title="Leaves" sub="All rows applied, approved and pending, then approved leave in the next 7 days." empty={feedGap(feeds.leaves, SEND_LEAVE)}>
        <Table
          head={['Outlet', 'Applied', 'Approved', 'Pending']}
          rows={outlets.map((o) => {
            const rows = leaves.filter((r) => outletKey(r.outlet_id) === o.key)
            const is = (s: string) => rows.filter((r) => (r.status ?? '').trim().toLowerCase() === s).length
            return [o.label, rows.length, is('approved'), is('pending')]
          })}
        />
        <div className="mt-4">
          <Table head={['Date', 'Approved leave']} rows={next.map((d) => [shortDate(d), onApprovedLeave(leaves, d).map((l) => `${l.staff_name} (${outletLabel(l.outlet_id)})`).join(', ') || '—'])} />
        </div>
      </Card>

      <Card title="Repeat patterns" sub="Late 3 or more times this month, or absent 2 or more rostered days in a row." empty={feedGap(feeds.attendance, SEND_ATT) ?? (lateBy.length || absences.length ? undefined : 'No repeat late-comers or consecutive absences in the rows so far.')}>
        <div className="grid gap-6 md:grid-cols-2">
          <Table head={['Late this month', 'Times']} rows={lateBy.map((r) => { const [n, k] = r.label.split('|'); return [`${n} · ${nameOf(k)}`, r.count] })} />
          <Table head={['Absent in a row', 'Days']} rows={absences.map((a) => [`${a.name} · ${nameOf(a.outlet)}`, a.days])} />
        </div>
      </Card>

      <Card title="Payroll against sales" sub="Latest salary month as a percentage of that month's net sales." empty={feedGap(feeds.payroll, SEND_PAY)}>
        <Table head={['Outlet', 'Month', 'Gross pay', '% of net sales', 'Note']} rows={payRows} />
      </Card>

      <Card title="Staff documents" sub="Contract and ID expiry in the next 60 days." empty="No feed yet: send a register with staff name, outlet, document type and expiry date." />
    </>
  )
}
