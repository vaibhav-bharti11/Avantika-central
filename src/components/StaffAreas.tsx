import { staffAreas } from '../data/feeds'
import type { PersonDay } from '../data/feeds'
import { Table, Phase2Lock } from './ui'

/** Kitchen and floor, side by side. For more than one day, present, late and absent count shifts. */
export function StaffAreas({ people }: { people: PersonDay[] }) {
  const rows = staffAreas(people)
  if (!rows) return <Phase2Lock />
  return <Table head={['Team', 'Total staff', 'Present', 'Late', 'Absent']} rows={rows.map((r) => [r.area, r.staff, r.present, r.late, r.absent])} />
}
