// Test inputs only; nothing here is shipped or shown in the app.
import assert from 'node:assert/strict'
import test from 'node:test'
import { businessDate, costPerLead, dayCount, firstSeen, inr, personDays, staffArea, stages } from '../src/data/feeds.ts'
import { billTarget, rankOf, recentOffers, reviewsAbout, topCompetitors } from '../src/data/kpis.ts'
import { feedHandler } from '../netlify/functions/_feeds.mjs'
import { makeSession, COOKIE } from '../netlify/functions/_auth.mjs'

test('business date turns over at 06:00 IST', () => {
  assert.equal(businessDate(new Date('2026-12-10T19:30:00Z')), '2026-12-10') // 01:00 IST on the 11th
  assert.equal(businessDate(new Date('2026-12-11T00:31:00Z')), '2026-12-11') // 06:01 IST
})

test('money uses Indian grouping with no decimals', () => {
  assert.equal(inr(1234567.8).replace(/\s/g, ''), '₹12,34,568')
  assert.equal(inr(null), '—')
})

test('a repeat phone number counts once, on the day first seen', () => {
  const got = firstSeen([{ date: '2026-12-05', phone: '+91 98111 11111' }, { date: '2026-11-30', phone: '9811111111' }, { date: '2026-12-02', phone: '12' }])
  assert.deepEqual(got.map((r) => r.date), ['2026-11-30'])
})

test('cost per lead never mixes months and stays empty without leads or spend', () => {
  const spend = [{ month: '2026-12', outlet_id: '457505', channel: 'Meta', spend_inr: '1,000' }]
  const leads = [{ date: '2026-12-01', outlet_id: 'Kampai', source: 'ig' }, { date: '2026-11-30', outlet_id: '457505', source: 'fb' }]
  assert.equal(costPerLead(spend, leads, '2026-12', 'kampai', 'Meta'), 1000)
  assert.equal(costPerLead(spend, leads, '2026-11', 'kampai'), null)
  assert.equal(costPerLead(spend, [], '2026-12'), null)
})

test('stages keep the sheet labels and age from stage_updated_on', () => {
  const s = stages([{ stage: 'Followup', stage_updated_on: '2026-12-06', date: '2026-01-01' }], '2026-12-10')
  const f = s.find((x) => x.label === 'Followup')!
  assert.deepEqual([f.count, f.avgDays], [1, 4])
})

test('late is over 10 minutes after shift start, across midnight; an open day never invents an absence', () => {
  const roster = ['A', 'B', 'C'].map((n) => ({ date: '2026-12-10', outlet_id: '457505', staff_name: n, shift_start: n === 'B' ? '23:55' : '18:00', shift_end: '02:00' }))
  const att = [
    { date: '2026-12-10', outlet_id: 'Kampai', staff_name: 'A', clock_in: '6:10 PM', clock_out: '01:00', status: 'present' },
    { date: '2026-12-10', outlet_id: 'Kampai', staff_name: 'B', clock_in: '00:10', clock_out: '02:00', status: 'present' },
  ]
  const p = personDays(att, roster, '2026-12-10')
  const by = (n: string) => p.find((x) => x.name === n)!
  assert.deepEqual([by('A').late, by('A').earlyOut], [false, true])
  assert.equal(by('B').late, true)
  // Today: a rostered person with no clock-in yet is not absent, and the day's absent stays unknown.
  assert.equal(by('C').absent, null)
  assert.equal(dayCount('kampai', '2026-12-10', p, [])?.absent, null)
  // A past day with an explicit absent row is an absence.
  const past = personDays([{ date: '2026-12-09', outlet_id: 'Kampai', staff_name: 'D', status: 'absent' }], [], '2026-12-10')
  assert.equal(past[0].absent, true)
  assert.equal(dayCount('kampai', '2026-12-10', p, [])?.present, 2)
})

test('future shifts and a roster without attendance are unknown, never an absence', () => {
  const shift = (date: string) => ({ date, outlet_id: '457505', staff_name: 'A', shift_start: '12:00' })
  const mark = { date: '2026-12-10', outlet_id: '457505', staff_name: 'B', clock_in: '11:00' }
  assert.equal(personDays([], [shift('2026-12-10')], '2026-12-10')[0].absent, null)
  const p = personDays([mark], [shift('2026-12-11')], '2026-12-10')
  assert.equal(p.find((x) => x.name === 'A')!.absent, null)
})

test('personal feeds need a session and a private workbook', async () => {
  process.env.DASH_SESSION_SECRET = 'x'.repeat(40)
  delete process.env.DASH_GOOGLE_SA_JSON
  delete process.env.DASH_PEOPLE_SHEET_ID
  const run = feedHandler('Leads')
  assert.equal((await run(new Request('https://h/api/leads'))).status, 401)
  const res = await run(new Request('https://h/api/leads', { headers: { cookie: `${COOKIE}=${makeSession()}` } }))
  assert.equal(res.status, 503)
})

test('kitchen and floor come from the department, else the role', () => {
  assert.deepEqual(['Commis', 'Kitchen Steward', 'Steward', 'Captain', 'Accountant'].map((r) => staffArea(r)), ['Kitchen', 'Kitchen', 'Floor', 'Floor', 'Other'])
  assert.equal(staffArea('Manager', 'Kitchen'), 'Kitchen')
})

test('competitors: seven within 3 km, three more within 10 km, none beyond', () => {
  const row = (i: number, km: number) => ({ as_of: '2026-12-01', name: `P${i}`, distance_km: String(km), google_rating: String(5 - i / 10) })
  const got = topCompetitors([...Array.from({ length: 9 }, (_, i) => row(i, 2)), row(9, 5), row(10, 8), row(11, 10), row(12, 9), row(13, 12)])
  assert.deepEqual([got.near.length, got.far.map((p) => p.name)], [7, ['P9', 'P10', 'P11']])
  assert.deepEqual(rankOf({ name: 'us', km: null, google: 4.75, reviews: null, zomato: null }, got.near, 'google'), { rank: 4, of: 8 })
})

test('offers count if they ran in the last 30 days', () => {
  const rows = [{ start_date: '2026-10-01', end_date: '2026-11-01' }, { start_date: '2026-11-01', end_date: '2026-11-20' }, { start_date: '2026-12-01', end_date: '' }, { start_date: '2026-12-20', end_date: '' }]
  assert.deepEqual(recentOffers(rows, '2026-12-11').map((r) => r.start_date), ['2026-11-01', '2026-12-01'])
})

test('a customer info target is 40% of bills; reviews are found by tag or word', () => {
  assert.equal(billTarget(831), 333)
  assert.equal(reviewsAbout([{ categories: 'Service; Menu', text: 'x' }, { text: 'The service was slow' }, { text: 'servicewise fine' }], 'service').length, 2)
})

import { resolveTargets, KPI_DEFAULTS } from '../src/data/kpiTargets.ts'
import { validateKpiTarget } from '../netlify/functions/_targets.mjs'

test('saved KPI targets: latest row wins, bad rows and other outlets ignored, defaults otherwise', () => {
  const rows = [
    { outlet_id: '80706', kpi: 'customer_info_pct', value: '50', set_at: '2026-12-01T10:00:00+05:30' },
    { outlet_id: '80706', kpi: 'customer_info_pct', value: '55', set_at: '2026-12-05T10:00:00+05:30' },
    { outlet_id: '80706', kpi: 'google_rating_bar', value: '9', set_at: '2026-12-06T10:00:00+05:30' },
    { outlet_id: '80706', kpi: 'zomato_rating_bar', value: '', set_at: '2026-12-06T10:00:00+05:30' },
    { outlet_id: '150385', kpi: 'feedbacks_pct', value: '70', set_at: '2026-12-06T10:00:00+05:30' },
  ]
  const { targets } = resolveTargets(rows, '80706')
  assert.equal(targets.customer_info_pct, 55)
  assert.equal(targets.google_rating_bar, KPI_DEFAULTS.google_rating_bar)
  assert.equal(targets.zomato_rating_bar, KPI_DEFAULTS.zomato_rating_bar)
  assert.equal(targets.feedbacks_pct, 40)
})

test('KPI target writes accept only plain in-range numbers for known outlets and KPIs', () => {
  const now = new Date('2026-12-04T05:00:00Z')
  const ok = validateKpiTarget({ outlet_id: '457511', kpi: 'google_rating_bar', value: 4.4 }, now)
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.row.slice(0, 3), ['457511', 'google_rating_bar', '4.4'])
  for (const bad of [
    { outlet_id: '1', kpi: 'feedbacks_pct', value: 40 },
    { outlet_id: '80706', kpi: 'constructor', value: 40 },
    { outlet_id: '80706', kpi: 'feedbacks_pct', value: '=1+1' },
    { outlet_id: '80706', kpi: 'feedbacks_pct', value: 40.5 },
    { outlet_id: '80706', kpi: 'feedbacks_pct', value: 0 },
    { outlet_id: '80706', kpi: 'feedbacks_pct', value: 101 },
    { outlet_id: '80706', kpi: 'zomato_rating_bar', value: 5.5 },
  ]) assert.equal(validateKpiTarget(bad as never, now).ok, false, JSON.stringify(bad))
})

import { attendancePct, rangeCounts, namesWith, staffAreas, spendByCategory, reportsByType, datesBetween, WALLET } from '../src/data/feeds.ts'
import { zomatoSplit } from '../src/data/kpis.ts'
import { buildAlerts, isRemovedRow } from '../src/data/founder.ts'

test('attendance over a range counts shifts and lists names with their count', () => {
  const day = (date: string, name: string, clock: string) => ({ date, outlet_id: '457511', staff_name: name, role: 'Server', clock_in: clock, status: clock ? 'present' : 'absent' })
  const people = personDays([day('2026-12-01', 'Asha', '18:00'), day('2026-12-02', 'Asha', '18:00'), day('2026-12-02', 'Ravi', '')], [], '2026-12-05')
  const r = rangeCounts('elan', datesBetween('2026-12-01', '2026-12-02'), people, [])!
  // QA-010: a named list is the people who clocked in. It is not a staff total, so absent, the
  // denominator and the rate stay blank rather than being inferred by subtraction.
  assert.deepEqual([r.days, r.present, r.absent, r.staff, r.pct], [2, 2, null, null, null])
  assert.deepEqual(namesWith(people, 'present'), ['Asha ×2'])
  assert.deepEqual(namesWith(people, 'absent'), ['Ravi'])
})

test('an open day never reports absent or a rate from the named rows alone', () => {
  const row = (date: string, name: string, clock: string, status: string) => ({ date, outlet_id: '457511', staff_name: name, role: 'Server', clock_in: clock, status })
  const people = personDays([
    row('2026-12-22', 'Asha', '10:02', 'present'),
    row('2026-12-22', 'Ravi', '10:05', 'present'),
  ], [], '2026-12-22')
  const one = dayCount('elan', '2026-12-22', people, [])
  assert.equal(one?.present, 2)
  assert.equal(one?.absent, null)
  assert.equal(one?.halfDay, null)
  assert.equal(one?.total, null)
  assert.equal(attendancePct(one), null)
})

test('spend by category: blank Meta and Google rows are wallet top-ups, others keep their own name', () => {
  const s = (channel: string, category: string, spend_inr: string) => ({ month: '2026-12', outlet_id: '457511', channel, category, spend_inr })
  const out = spendByCategory([s('meta', '', '100'), s('google', 'Wallet top up', '50'), s('other', 'decoration', '30'), s('other', 'Flyers', '5'), s('other', '', '7')], '2026-12')
  assert.deepEqual(out.map((r) => [r.label, r.value]), [[WALLET, 150], ['Decoration', 30], ['Media shoot', null], ['Flyers', 5], ['Not categorised', 7]])
})

test('report types, Zomato dine-in against delivery, and the removed location', () => {
  const rows = [{ date: '2026-12-02', outlet_id: '457511', report: 'Opening', status: 'filled' }, { date: '2026-12-02', outlet_id: '457511', report: 'Opening', status: 'missed' }]
  const [opening, closing] = reportsByType(rows, 'elan', '2026-12-01', '2026-12-03')
  // One row per type per day, so the row count is what was scheduled and the status says how it went.
  assert.deepEqual([opening.scheduled, opening.filled, opening.missed, closing.filled, closing.scheduled], [2, 1, 1, null, null])
  const z = zomatoSplit([{ name: 'Zomato Delivery', rating: 3.5, count: 10 }, { name: 'Zomato Dining', rating: 4.4, count: 5 }])
  assert.deepEqual([z.dineIn?.rating, z.delivery?.rating], [4.4, 3.5])
  assert.equal(isRemovedRow({ business: 'Kampai DLF Promenade' }), true)
  assert.equal(isRemovedRow({ business: 'Embassy Promenade Mall' }), false)
})

test('per-day totals come from the same rows the card counts', async () => {
  const { serviceDays } = await import('../src/data/feeds.ts')
  const r = (date: string, outlet: string, report: string, status: string) => ({ date, outlet_id: outlet, report, status })
  const rows = [
    r('2026-12-22', 'kampai', 'Opening', 'missed'), r('2026-12-22', 'kampai', 'Closing', 'awaiting'),
    r('2026-12-22', 'kampai', 'Briefing', 'awaiting'), r('2026-12-22', 'kampai', 'Incident', 'awaiting'),
    r('2026-12-21', 'kampai', 'Opening', 'filled'), r('2026-12-21', 'kampai', 'Closing', 'filled'),
  ]
  const days = serviceDays(rows)
  const today = days.find((d) => d.date_ist === '2026-12-22')!
  // One due and not done is one miss; the three still inside their window are not failures.
  assert.deepEqual([today.reports_scheduled, today.submitted, today.missed, today.awaiting], ['4', '0', '1', '3'])
  assert.equal(Number(today.reports_scheduled) - Number(today.awaiting), 1)
})

test('a day is submitted only when every type expected that day came in', async () => {
  const { reportDayState } = await import('../src/data/feeds.ts')
  const r = (date: string, report: string, status: string) => ({ date, outlet_id: 'kampai', report, status })
  const closed = [r('2026-12-21', 'Opening', 'filled'), r('2026-12-21', 'Closing', 'missed'), r('2026-12-21', 'Briefing', 'filled'), r('2026-12-21', 'Incident', 'filled')]
  const open = [r('2026-12-22', 'Opening', 'filled'), r('2026-12-22', 'Closing', 'awaiting')]
  assert.equal(reportDayState(closed, 'kampai', '2026-12-21').state, 'missed')
  assert.equal(reportDayState(closed, 'kampai', '2026-12-21').note, '3 submitted, 1 missed (Closing), 0 awaiting')
  assert.equal(reportDayState(open, 'kampai', '2026-12-22').state, 'awaiting')
  // One due report missing marks the day, even while the other types are still inside their window.
  const mixed = [r('2026-12-22', 'Opening', 'missed'), r('2026-12-22', 'Closing', 'awaiting')]
  assert.equal(reportDayState(mixed, 'kampai', '2026-12-22').state, 'missed')
  // A day the source said nothing about is no record, not a zero.
  assert.equal(reportDayState(closed, 'kampai', '2026-12-20').state, 'none')
})

test('incidents are the filled Incident reports in the dates, newest first', async () => {
  const { incidentRows } = await import('../src/data/feeds.ts')
  const r = (date: string, report: string, status: string) => ({ date, outlet_id: '457511', report, status })
  const out = incidentRows([r('2026-12-02', 'Incident', 'filled'), r('2026-12-05', 'Incident', 'filled'), r('2026-12-03', 'Incident', 'missed'), r('2026-12-04', 'Opening', 'filled'), r('2026-11-30', 'Incident', 'filled')], 'elan', '2026-12-01', '2026-12-31')
  assert.deepEqual(out.map((x) => x.date), ['2026-12-05', '2026-12-02'])
})

test('a team total and a team absence are blank without a roster', () => {
  const row = (name: string, role: string, clock: string) => ({ date: '2026-12-22', outlet_id: '457511', staff_name: name, role, clock_in: clock, status: clock ? 'present' : 'absent' })
  const people = personDays([row('Asha', 'Server', '10:00'), row('Ravi', 'Chef', '09:00')], [], '2026-12-22')
  const areas = staffAreas(people)!
  const floor = areas.find((a) => a.area === 'Floor')!
  const kitchen = areas.find((a) => a.area === 'Kitchen')!
  // Present and late count shifts; the head count and absence come from the roster, which is absent.
  assert.equal(floor.present, 1)
  assert.equal(floor.staff, null)
  assert.equal(floor.absent, null)
  assert.equal(kitchen.present, 1)
  assert.equal(kitchen.staff, null)
})

test('the completion warning counts only due reports and stays silent when nothing is due', () => {
  const thresholds = { min_service_completion_pct: 80 }
  const service = (scheduled: number, submitted: number, awaiting: number, missed: number) => ({
    date_ist: '2026-12-22', outlet: 'Kampai', reports_scheduled: String(scheduled), submitted: String(submitted), awaiting: String(awaiting), missed: String(missed),
  })
  const alerts = (rows: ReturnType<typeof service>[]) => buildAlerts({
    outletId: null, days: [], today: '2026-12-22', thresholds, ratings: [], attendance: [], service: rows,
    margin: null, pay: null, costPerLead: null, missedReports: null, emptyNights: null,
  } as never)
  // 4 scheduled, 3 awaiting, so 1 due and that one is missing: a real failure, and the text must
  // count 1 due rather than 4.
  const kampai = alerts([service(4, 0, 3, 1)]).find((a) => a.key === 'service')
  assert.equal(!!kampai, true)
  assert.match(kampai!.text, /0 of 1 due/)
  assert.match(kampai!.text, /3 still awaiting/)
  // 1 submitted, 3 awaiting: 1 due and done, no warning.
  assert.equal(alerts([service(4, 1, 3, 0)]).some((a) => a.key === 'service'), false)
  // 2 due, none filed: a real failure.
  assert.equal(alerts([service(4, 0, 2, 2)]).some((a) => a.key === 'service'), true)
})

test('a name is normalised, so padding and doubled spaces do not read as one merged person', () => {
  const people = personDays(
    [{ date: '2026-12-20', outlet_id: 'kampai', staff_name: '  Asha   Kumari ', clock_in: '18:00', status: 'present' }],
    [],
    '2026-12-21',
  )
  assert.equal(people[0].name, 'Asha Kumari')
})
