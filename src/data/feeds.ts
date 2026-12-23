/** Pure calculations for the founder tabs. Everything comes from sheet rows; a missing value stays missing. */
export type Row = Record<string, string>

/** 'embassy' is a row that names Embassy without saying which restaurant: it counts in company totals only. */
export type OutletKey = 'kampai' | 'elan' | 'vasantkunj' | 'embassyC' | 'basque' | 'embassy'
export type OutletFilter = OutletKey | 'all'

/*
 * Confirmed against the Petpooja outlet list on 22 Dec 2026, by address:
 *   80706  "The Embassy"        Shop 308, 2nd Floor, DLF Promenade, Vasant Kunj, New Delhi 110037
 *   457511 "The Embassy Restaurant (A unit of Flavor Palate Private Limited)"
 *                               Shop 25-26-27 LG floor, Sec 70 Elan PIC Mall, Gurugram 122001
 * So 80706 is Vasant Kunj and 457511 is Elan. The sheet's own label for 457511 says Flavor Palate, which is
 * why this was the wrong way round until now.
 */
export const IDS_UNCONFIRMED = false
export const OUTLET_LIST: { key: Exclude<OutletKey, 'embassy'>; label: string; financeId?: string; color: string }[] = [
  { key: 'kampai', label: 'Kampai', financeId: '457505', color: 'var(--gold)' },
  { key: 'elan', label: 'Embassy Elan', financeId: '457511', color: 'var(--sage)' },
  { key: 'vasantkunj', label: 'Embassy Vasant Kunj', financeId: '80706', color: 'var(--plum)' },
  { key: 'embassyC', label: 'Embassy Catering', color: 'var(--teak)' },
  { key: 'basque', label: 'Basque', financeId: '150385', color: 'var(--ink)' },
]

const ALIASES: Record<string, OutletKey> = {
  '457505': 'kampai', kampai: 'kampai',
  '457511': 'elan', elan: 'elan', 'embassy elan': 'elan', 'embassy-elan': 'elan',
  '80706': 'vasantkunj', vasantkunj: 'vasantkunj', 'embassy vasant kunj': 'vasantkunj',
  // The attendance snapshot names the Vasant Kunj restaurant "Embassy2" internally while its own
  // organisation table shows it as "Embassy Vasant Kunj". Unmapped, its rows belonged to no outlet.
  embassy2: 'vasantkunj',
  embassyr: 'embassy', embassy: 'embassy', 'embassy restaurant': 'embassy',
  embassyc: 'embassyC', 'embassy catering': 'embassyC',
  '150385': 'basque', basque: 'basque',
}

/** Restaurants with a floor team. Embassy Catering is the catering wing: only leads and marketing apply to it. */
export const RESTAURANTS = OUTLET_LIST.filter((o) => o.key !== 'embassyC')
export const isEmbassyRestaurant = (k: string) => k === 'elan' || k === 'vasantkunj'
/** Said wherever a source records Embassy as one place, so neither restaurant can show it. */
export const splitNote = (source: string) => `${source} records Embassy as one place, so neither restaurant can show it on its own.`

/** Accepts the Petpooja outlet id or the outlet name. Embassy Catering has no id, so it is matched by name. */
export const outletKey = (v: string | undefined): OutletKey | undefined => ALIASES[(v ?? '').trim().toLowerCase()]
export const outletLabel = (v: string | undefined) => OUTLET_LIST.find((o) => o.key === outletKey(v))?.label ?? 'Unrecognised outlet'
export const forOutlet = (rows: Row[], f: OutletFilter, col = 'outlet_id') => (f === 'all' ? rows : rows.filter((r) => outletKey(r[col]) === f))

/* ───────── dates and money ───────── */

/** POS business date in Asia/Kolkata. The day turns over at 06:00, so late-night service stays with the previous day. */
export function businessDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now.getTime() - 6 * 3600 * 1000))
}
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
export const lastDays = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1))
export const isDate = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s))
export const prevMonth = (m: string) => addDays(`${m}-01`, -1).slice(0, 7)
export const shortDate = (d: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))
export const inr = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v)
export const pct = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : `${Math.round(v)}%`)
export const amount = (v: string | undefined): number | null => {
  const t = (v ?? '').replace(/[₹,\s]/g, '')
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null
}
const sum = (xs: (number | null)[]) => {
  const k = xs.filter((x): x is number => x !== null)
  return k.length ? k.reduce((a, b) => a + b, 0) : null
}

/* ───────── marketing and leads ───────── */

export type Channel = 'Meta' | 'Google' | 'Other'
export const CHANNELS: Channel[] = ['Meta', 'Google', 'Other']
export function channelOf(v: string | undefined): Channel {
  const s = (v ?? '').trim().toLowerCase()
  if (['meta', 'fb', 'ig', 'facebook', 'instagram'].includes(s)) return 'Meta'
  return s === 'google' ? 'Google' : 'Other'
}

const monthOf = (v: string | undefined) => (/^\d{4}-\d{2}/.test(v ?? '') ? v!.slice(0, 7) : '')

export function spendTotal(spend: Row[], month: string, outlet: OutletFilter = 'all', channel?: Channel): number | null {
  return sum(forOutlet(spend, outlet).filter((r) => monthOf(r.month) === month && (!channel || channelOf(r.channel) === channel)).map((r) => amount(r.spend_inr)))
}

export function leadCount(leads: Row[], month: string, outlet: OutletFilter = 'all', channel?: Channel): number {
  return forOutlet(leads, outlet).filter((r) => monthOf(r.date) === month && (!channel || channelOf(r.source) === channel)).length
}

/** Spend over leads for the same month, outlet and channel. No spend row or no leads means no figure. */
export function costPerLead(spend: Row[], leads: Row[], month: string, outlet: OutletFilter = 'all', channel?: Channel): number | null {
  const s = spendTotal(spend, month, outlet, channel)
  const n = leadCount(leads, month, outlet, channel)
  return s === null || n === 0 ? null : s / n
}

export const phoneKey = (v: string | undefined) => {
  const d = (v ?? '').replace(/\D/g, '')
  return d.length >= 10 ? d.slice(-10) : ''
}

/** One row per phone number: the first time it was seen, across the whole sheet. */
export function firstSeen(leads: Row[]): Row[] {
  const seen = new Map<string, Row>()
  for (const r of leads.filter((x) => isDate(x.date)).sort((a, b) => a.date.localeCompare(b.date))) {
    const k = phoneKey(r.phone)
    if (k && !seen.has(k)) seen.set(k, r)
  }
  return [...seen.values()]
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const STAGES = ['New', 'Contacted', 'Followup', 'Future Follow Up', 'Not Interested', 'Booked']

export interface StageRow { label: string; count: number; share: number; avgDays: number | null }

/** Funnel in team order, using each label as the sheet writes it. Ageing counts from stage_updated_on only. */
export function stages(leads: Row[], today: string): StageRow[] {
  const groups = new Map<string, { label: string; rows: Row[] }>(STAGES.map((s) => [norm(s), { label: s, rows: [] }]))
  for (const r of leads) {
    const raw = (r.stage ?? '').trim() || 'No stage'
    const g = groups.get(norm(raw)) ?? { label: raw, rows: [] }
    if (!g.rows.length) g.label = raw
    g.rows.push(r)
    groups.set(norm(raw), g)
  }
  return [...groups.values()].map(({ label, rows }) => {
    const ages = rows.filter((r) => isDate(r.stage_updated_on)).map((r) => (Date.parse(today) - Date.parse(r.stage_updated_on)) / 864e5)
    return { label, count: rows.length, share: leads.length ? (100 * rows.length) / leads.length : 0, avgDays: ages.length ? ages.reduce((a, b) => a + b, 0) / ages.length : null }
  })
}

export const weekStart = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7))

export function pipeline(leads: Row[], today: string): { week: string; rows: Row[] }[] {
  const by = new Map<string, Row[]>()
  for (const r of leads.filter((x) => isDate(x.event_date) && x.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date)))
    by.set(weekStart(r.event_date), [...(by.get(weekStart(r.event_date)) ?? []), r])
  return [...by.entries()].map(([week, rows]) => ({ week, rows }))
}

export function countBy(rows: Row[], key: (r: Row) => string): { label: string; count: number; share: number }[] {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([label, count]) => ({ label, count, share: (100 * count) / rows.length }))
}

/* ───────── attendance ───────── */

/** "18:05", "6:05 PM" → minutes after midnight. */
export function minutes(v: string | undefined): number | null {
  const m = (v ?? '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?$/i)
  if (!m) return null
  let h = Number(m[1])
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0)
  return h < 24 && Number(m[2]) < 60 ? h * 60 + Number(m[2]) : null
}
/** Signed gap a − b in minutes, taking the short way round midnight. */
const gap = (a: number, b: number) => ((((a - b) % 1440) + 2160) % 1440) - 720

/**
 * A name as the source wrote it, with the spacing normalised. The attendance export pads names and
 * sometimes runs two together with extra spaces, which read as one merged name in a list of people.
 */
export const cleanName = (v: string | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()
const personKey = (r: Row) => `${outletKey(r.outlet_id) ?? r.outlet_id}|${cleanName(r.staff_name).toLowerCase()}`

export interface PersonDay {
  date: string; outlet: OutletKey | undefined; name: string; role: string
  clockIn: string; clockOut: string; department: string
  rostered: boolean; present: boolean; /** null on an open day: not being in yet is not an absence. */ absent: boolean | null; leave: boolean; late: boolean; earlyOut: boolean
}

/**
 * Joins attendance to roster by date, outlet and name.
 * Present = a clock-in exists. Absent = rostered (or marked absent) with none. Late = clock-in over 10 minutes after shift start.
 * A rostered shift counts as absent only up to today, and only once that outlet has attendance rows for the day:
 * a future shift, or a roster with no attendance feed, says nothing about who turned up.
 */
export function personDays(attendance: Row[], roster: Row[], today: string): PersonDay[] {
  const key = (r: Row) => `${r.date}|${personKey(r)}`
  const named = (r: Row) => isDate(r.date) && !!(r.staff_name ?? '').trim()
  const shifts = new Map(roster.filter(named).map((r) => [key(r), r]))
  const marks = new Map(attendance.filter(named).map((r) => [key(r), r]))
  return [...new Set([...shifts.keys(), ...marks.keys()])].map((k) => {
    const s = shifts.get(k)
    const a = marks.get(k)
    const base = (a ?? s)!
    const status = (a?.status ?? '').trim().toLowerCase()
    const inAt = minutes(a?.clock_in)
    const outAt = minutes(a?.clock_out)
    const start = minutes(s?.shift_start)
    const end = minutes(s?.shift_end)
    const present = !!(a?.clock_in ?? '').trim()
    const leave = status === 'leave'
    return {
      date: base.date, outlet: outletKey(base.outlet_id), name: cleanName(base.staff_name), role: (a?.role || s?.role || '').trim(),
      clockIn: a?.clock_in ?? '', clockOut: a?.clock_out ?? '', department: (a?.department || s?.department || '').trim(),
      rostered: !!s, present, leave,
      // Only an explicit absent row makes someone absent, and only once the day is behind us. Deriving
      // it from "rostered but no clock-in" called people absent while their shift was still running.
      // Someone who clocked in or is on leave is not absent; a day still running has no verdict at all;
      // and on a past day only an explicit absent row makes an absence.
      absent: present || leave ? false : base.date < today ? status === 'absent' : null,
      late: present && (inAt !== null && start !== null ? gap(inAt, start) > 10 : status === 'late'),
      earlyOut: present && outAt !== null && end !== null && gap(outAt, end) < -10,
    }
  })
}

export interface DayCount {
  date: string
  present: number
  /** The source's own absent figure. Null when the source has not closed the day yet (today), so nothing is invented. */
  absent: number | null
  /** The source's own half-day figure: people who clocked enough hours for a half day, counted apart from present and absent. */
  halfDay: number | null
  late: number | null
  /** The head count the rate is measured against: the roster's, or the portal's own staff_total. Null when neither exists. */
  total: number | null
  source: 'names' | 'counts'
}

/** Per outlet and day: named rows when the people workbook has them, otherwise the GeoAttend daily counts. */
export function dayCount(outlet: OutletKey, date: string, people: PersonDay[], counts: Row[]): DayCount | null {
  const mine = people.filter((p) => p.outlet === outlet && p.date === date)
  if (mine.length && mine.some((p) => p.present || p.absent)) {
    const present = mine.filter((p) => p.present).length
    // QA-010: a named list is only the people who clocked in. Absent is never total minus present,
    // half day is not in this source, and the denominator is the roster's head count or nothing at
    // all - never the number of rows that came back. An open day therefore shows present and late
    // and no absent, no half day and no rate.
    return { date, present, absent: null, halfDay: null, late: mine.filter((p) => p.late).length, total: null, source: 'names' }
  }
  const c = counts.find((r) => r.date_ist === date && outletKey(r.outlet) === outlet)
  if (!c) return null
  const total = amount(c.staff_total)
  const present = amount(c.present)
  if (total === null || present === null) return null
  // Absent, late and half day are the source's own figures. Absent stays null when the source has not
  // closed the day: subtracting present from total put half days and pending clock-outs in the absent
  // bucket and read 19 absent on a day the portal calls open.
  return { date, present, absent: amount(c.absent), halfDay: amount(c.half_day), late: amount(c.late), total, source: 'counts' }
}

export const attendancePct = (d: DayCount | null) => (d && d.total != null && d.total > 0 ? (100 * d.present) / d.total : null)

/** Longest run of absences ending at each person's latest rostered day. */
export function consecutiveAbsences(people: PersonDay[], min = 2) {
  const by = new Map<string, PersonDay[]>()
  for (const p of people.filter((x) => x.present || x.absent)) by.set(`${p.outlet}|${p.name}`, [...(by.get(`${p.outlet}|${p.name}`) ?? []), p])
  return [...by.values()]
    .map((days) => {
      const sorted = days.sort((a, b) => b.date.localeCompare(a.date))
      const n = sorted.findIndex((d) => !d.absent)
      return { name: sorted[0].name, outlet: sorted[0].outlet, days: n === -1 ? sorted.length : n, last: sorted[0].date }
    })
    .filter((x) => x.days >= min)
    .sort((a, b) => b.days - a.days)
}

/* ───────── roster, leave, reports, payroll ───────── */

export const shiftFilled = (r: Row) => !!(r.staff_name ?? '').trim() && (r.status ?? '').trim().toLowerCase() !== 'absent'

export const onApprovedLeave = (leaves: Row[], date: string) =>
  leaves.filter((l) => (l.status ?? '').trim().toLowerCase() === 'approved' && isDate(l.from_date) && isDate(l.to_date) && l.from_date <= date && l.to_date >= date)

export type ReportState = 'submitted' | 'missed' | 'awaiting' | 'none'

/**
 * Per outlet per day totals from the service app's own rows, in the shape the rest of the page reads.
 * Both the card and the alerts take their numbers from here, so the same day cannot be counted two ways.
 */
export function serviceDays(rows: Row[]): Row[] {
  const by = new Map<string, { date: string; outlet: string; scheduled: number; submitted: number; missed: number; awaiting: number }>()
  for (const r of rows) {
    const key = `${r.outlet_id}|${r.date}`
    let d = by.get(key)
    if (!d) {
      d = { date: r.date, outlet: r.outlet_id, scheduled: 0, submitted: 0, missed: 0, awaiting: 0 }
      by.set(key, d)
    }
    d.scheduled += 1
    const st = (r.status ?? '').trim()
    if (st === 'filled') d.submitted += 1
    else if (st === 'missed') d.missed += 1
    else if (st === 'awaiting') d.awaiting += 1
  }
  return [...by.values()].map((d) => ({
    date_ist: d.date,
    outlet: d.outlet,
    reports_scheduled: String(d.scheduled),
    submitted: String(d.submitted),
    missed: String(d.missed),
    awaiting: String(d.awaiting),
  }))
}

/**
 * One outlet on one day, from the service app's own rows: each type is a row, so a day is submitted
 * only when every type expected that day came in.
 */
export function reportDayState(rows: Row[], outlet: OutletKey, date: string): { state: ReportState; note: string } {
  const of = forOutlet(rows, outlet).filter((r) => r.date === date)
  if (!of.length) return { state: 'none', note: 'no record' }
  const is = (re: RegExp) => of.filter((r) => re.test((r.status ?? '').trim())).length
  const submitted = is(/^(filled|submitted|done|yes)$/i)
  const missed = is(/^(missed|no|not filled)$/i)
  const waiting = is(/^awaiting$/i)
  const missedTypes = [...new Set(of.filter((r) => /^(missed|no|not filled)$/i.test((r.status ?? '').trim())).map((r) => (r.report ?? '').trim()).filter(Boolean))]
  return {
    // A day that has a due report missing is a miss, even while other types are still open: the
    // mark has to agree with the alert, which counts that miss.
    state: missed > 0 ? 'missed' : waiting > 0 ? 'awaiting' : submitted > 0 ? 'submitted' : 'none',
    note: `${submitted} submitted, ${missed} missed${missedTypes.length ? ` (${missedTypes.join(', ')})` : ''}, ${waiting} awaiting`,
  }
}

export function reportState(service: Row[], outlet: OutletKey, date: string): { state: ReportState; note: string } {
  const r = service.find((x) => x.date_ist === date && outletKey(x.outlet) === outlet)
  if (!r) return { state: 'none', note: 'no record' }
  const [sub, missed, waiting] = [r.submitted, r.missed, r.awaiting].map((v) => amount(v) ?? 0)
  const note = `${sub} submitted, ${missed} missed, ${waiting} awaiting`
  return { state: waiting > 0 ? 'awaiting' : missed > 0 ? 'missed' : sub > 0 ? 'submitted' : 'none', note }
}

/** Missed service reports in the 7 days ending today; null when the outlet has no records. */
export function missedReports(service: Row[], outlet: OutletKey, today: string): number | null {
  const days = new Set(lastDays(today, 7))
  const rows = service.filter((r) => days.has(r.date_ist) && outletKey(r.outlet) === outlet)
  return rows.length ? rows.reduce((t, r) => t + (amount(r.missed) ?? 0), 0) : null
}

/** Nights in the next 7 with nothing booked; null while the Events feed has no rows. */
export function emptyNights(events: Row[], outlet: OutletKey, today: string): number | null {
  if (!events.length) return null
  const mine = forOutlet(events, outlet)
  return lastDays(addDays(today, 6), 7).filter((d) => !mine.some((e) => e.date === d)).length
}

/** Distinct phone numbers first seen between two dates; null while there is no leads feed. */
export function numbersCollected(leads: Row[], start: string, end: string, outlet: OutletFilter = 'all'): number | null {
  if (!leads.length) return null
  return forOutlet(firstSeen(leads), outlet).filter((r) => r.date >= start && r.date <= end).length
}

export type StaffArea = 'Kitchen' | 'Floor' | 'Other'
/** From the department column when the sheet has one, otherwise from the role. */
export function staffArea(role: string, department = ''): StaffArea {
  const v = (department || role).toLowerCase()
  if (/kitchen|chef|cook|commis|tandoor|baker|bakery|pastry|halwai|butcher|dish ?wash|\bboh\b|\bcdp\b|\bdcdp\b/.test(v)) return 'Kitchen'
  return /floor|server|service|waiter|steward|captain|host|bar|cashier|manager|runner|valet|\bfoh\b/.test(v) ? 'Floor' : 'Other'
}

/** Kitchen and floor counts over the given person-days; null when there are no named rows. */
export function staffAreas(people: PersonDay[]) {
  if (!people.length) return null
  return (['Kitchen', 'Floor', 'Other'] as const)
    .map((area) => {
      const mine = people.filter((p) => staffArea(p.role, p.department) === area)
      // Total staff is the roster's own head count for the area: the distinct people it schedules.
      // Absent is an explicit absence, never a subtraction. Both stay null when the roster does not
      // reach this outlet, so a named list of clock-ins cannot pose as a head count.
      const rostered = new Set(mine.filter((p) => p.rostered).map((p) => p.name))
      const staff = rostered.size || null
      // An absence only means something against a roster: with no roster there is nothing to be absent
      // from, so it stays blank rather than counting a named list's gaps as absences.
      const absent = mine.some((p) => p.rostered) ? mine.filter((p) => p.absent).length : null
      return { area, staff, present: mine.filter((p) => p.present).length, late: mine.filter((p) => p.late).length, absent }
    })
    .filter((r) => r.area !== 'Other' || r.present || r.staff !== null)
}

/* ───────── a chosen stretch of dates ───────── */

export const datesBetween = (start: string, end: string) => lastDays(end, Math.max(1, Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1))

/** Attendance over several days: present, late and absent count shifts; staff is the latest head count seen. */
export function rangeCounts(outlet: OutletKey, dates: string[], people: PersonDay[], counts: Row[]) {
  const found = dates.map((d) => dayCount(outlet, d, people, counts)).filter((d): d is DayCount => d !== null)
  if (!found.length) return null
  const head = counts.filter((r) => outletKey(r.outlet) === outlet && dates.includes(r.date_ist)).sort((a, b) => a.date_ist.localeCompare(b.date_ist)).pop()
  const late = found.map((d) => d.late).filter((v): v is number => v !== null)
  const present = found.reduce((t, d) => t + d.present, 0)
  const absents = found.map((d) => d.absent).filter((v): v is number => v !== null)
  const absent = absents.length ? absents.reduce((a, b) => a + b, 0) : null
  const halves = found.map((d) => d.halfDay).filter((v): v is number => v !== null)
  const halfDay = halves.length ? halves.reduce((a, b) => a + b, 0) : null
  return {
    days: found.length, present, absent, halfDay, late: late.length ? late.reduce((a, b) => a + b, 0) : null,
    // QA-010: the denominator is the roster's or the portal's head count. Counting the named rows
    // that came back made a partial list of clock-ins look like a staff total.
    staff: amount(head?.staff_total) ?? found[found.length - 1].total ?? null,
    // A rate needs both halves: with absent unknown (an open day) there is no percentage to show.
    pct: absent !== null && present + absent > 0 ? (100 * present) / (present + absent) : null,
    fromNames: found.some((d) => d.source === 'names'),
  }
}

/** "Asha, Ravi ×3": who was present, late or absent, with the number of shifts when it is more than one. */
export function namesWith(people: PersonDay[], flag: 'present' | 'late' | 'absent'): string[] {
  const n = new Map<string, number>()
  for (const p of people) if (p[flag]) n.set(p.name, (n.get(p.name) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, k]) => (k > 1 ? `${name} ×${k}` : name))
}

/* ───────── marketing expense by category ───────── */

export const WALLET = 'Social platform wallet top-ups'
export const SPEND_CATEGORIES = [WALLET, 'Decoration', 'Media shoot']

/** The sheet's category column when it has one; otherwise Meta and Google rows are wallet top-ups. */
export function spendCategory(r: Row): string {
  const c = (r.category ?? '').trim()
  if (!c) return channelOf(r.channel) === 'Other' ? 'Not categorised' : WALLET
  if (/wallet|top.?up/i.test(c)) return WALLET
  return SPEND_CATEGORIES.find((s) => s.toLowerCase() === c.toLowerCase()) ?? c[0].toUpperCase() + c.slice(1)
}

export function spendByCategory(spend: Row[], month: string, outlet: OutletFilter = 'all') {
  const rows = forOutlet(spend, outlet)
  const last = prevMonth(month)
  const total = (m: string, c: string) => sum(rows.filter((r) => monthOf(r.month) === m && spendCategory(r) === c).map((r) => amount(r.spend_inr)))
  const extra = [...new Set(rows.filter((r) => [month, last].includes(monthOf(r.month))).map(spendCategory))].filter((c) => !SPEND_CATEGORIES.includes(c)).sort()
  return [...SPEND_CATEGORIES, ...extra].map((label) => ({ label, value: total(month, label), before: total(last, label) }))
}

/* ───────── the four manager reports ───────── */

export const REPORT_TYPES = ['Opening', 'Closing', 'Briefing', 'Incident'] as const

/**
 * Filled, missed and scheduled per report type between two dates; null for a type with no rows.
 *
 * The feed emits one row per type per day, and only for a day the service app expected that type, so
 * the number of rows is the number scheduled and the status says how each one went.
 */
export function reportsByType(rows: Row[], outlet: OutletFilter, start: string, end: string) {
  const mine = forOutlet(rows, outlet).filter((r) => r.date >= start && r.date <= end)
  return REPORT_TYPES.map((type) => {
    const of = mine.filter((r) => (r.report ?? '').trim().toLowerCase().startsWith(type.toLowerCase()))
    const is = (re: RegExp) => of.filter((r) => re.test((r.status ?? '').trim())).length
    return {
      type,
      scheduled: of.length || null,
      filled: of.length ? is(/^(filled|submitted|done|yes)$/i) : null,
      missed: of.length ? is(/^(missed|no|not filled)$/i) : null,
    }
  })
}

/** Incident reports that were filled (an incident was recorded) between two dates, newest first. `details` is an optional column. */
export function incidentRows(rows: Row[], outlet: OutletFilter, start: string, end: string) {
  return forOutlet(rows, outlet)
    .filter((r) => r.date >= start && r.date <= end && /^incident/i.test((r.report ?? '').trim()) && /^(filled|submitted|done|yes)$/i.test((r.status ?? '').trim()))
    .sort((a, b) => b.date.localeCompare(a.date))
}
