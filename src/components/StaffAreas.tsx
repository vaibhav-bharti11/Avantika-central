import { staffAreas } from '../data/feeds'
import type { PersonDay } from '../data/feeds'
import { Table, NoData } from './ui'

/** Kitchen and floor, side by side. For more than one day, present, late and absent count shifts. */
export function StaffAreas({ people }: { people: PersonDay[] }) {
  const rows = staffAreas(people)
  if (!rows) return <NoData />
  const blank = (v: number | null) => (v == null ? '—' : v)
  // Neither source records a department, so every person lands in Other. Rather than show a Kitchen row
  // with nobody in it, which reads as a kitchen with no staff, say what the data actually is: one team,
  // with the roster's own head count and absence.
  // A split needs a source that actually records a department or a real role. Generic words like
  // EMPLOYEE or MANAGER are not a team, so with only those the outlet is shown as one team.
  const hasDept = people.some((p) => (p.department ?? '').trim() !== '' || !/^(employee|manager|staff|worker)?$/i.test((p.role ?? '').trim()))
  const split = hasDept && rows.some((r) => r.area !== 'Other')
  const multiDay = new Set(people.map((p) => p.date)).size > 1
  const rostered = new Set(people.filter((p) => p.rostered).map((p) => p.name))
  const shown = split
    ? rows
    : [{
        area: 'All staff (no department recorded)',
        staff: rostered.size || null,
        present: people.filter((p) => p.present).length,
        late: people.filter((p) => p.late).length,
        absent: people.some((p) => p.rostered) ? people.filter((p) => p.absent).length : null,
      }]
  return (
    <>
      <Table
        head={['Team', 'Total staff', multiDay ? 'Present (shifts)' : 'Present', 'Late', 'Absent']}
        rows={shown.map((r) => [r.area, blank(r.staff), r.present, blank(r.late), blank(r.absent)])}
      />
      {!split && <p className="mt-2 text-[10px] text-[var(--ink-faint)]">Neither the attendance app nor the roster records a department, so Kitchen and Floor cannot be split apart; the head count and absence are the outlet's own.</p>}
    </>
  )
}
