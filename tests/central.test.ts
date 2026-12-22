// The central table -> the four system tabs. Test inputs only; nothing here is shipped.
import assert from 'node:assert/strict'
import test from 'node:test'
import { METRIC_KEYS, normaliseDays, normaliseMetrics } from '../supabase/functions/_shared/central.mjs'
import { liveTab, centralConfigured } from '../netlify/functions/_central.mjs'

process.env.DASH_SESSION_SECRET = 'y'.repeat(48)
process.env.CENTRAL_SUPABASE_URL = 'https://central.test'
process.env.CENTRAL_SUPABASE_KEY = 'service-key'

const tab = (name: string) => new Request(`https://x.test/api/sheet?tab=${name}`)

const row = (over: Record<string, unknown> = {}, metrics: Record<string, unknown> = {}) => ({
  system: 'geo-attendance',
  outlet: 'Kampai',
  date: '2026-12-20',
  metrics: { ...Object.fromEntries(METRIC_KEYS.map((k: string) => [k, null])), staff_present: 11, staff_total: 19, staff_absent: 8, attendance_pct: 57.9, ...metrics },
  fetched_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  ...over,
})

const istDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

function stubFetch(rows: unknown[]) {
  const original = globalThis.fetch
  globalThis.fetch = (async () => new Response(JSON.stringify(rows), { headers: { 'content-type': 'application/json' } })) as typeof fetch
  return () => { globalThis.fetch = original }
}

test('a day with an outlet outside the contract is skipped, not guessed at', () => {
  const out = normaliseDays({ days: [
    { date: '2026-12-20', outlet: 'Kampai', metrics: { walkins: 4 } },
    { date: '2026-12-20', outlet: 'Embassy Connaught', metrics: { walkins: 9 } },
    { date: '2026-13-01', outlet: 'Basque', metrics: { walkins: 1 } },
  ] }, 'walk-in-leads')
  assert.equal(out.ok, true)
  assert.equal(out.rows.length, 1)
  assert.equal(out.skipped, 2)
  assert.equal(out.rows[0].metrics.walkins, 4)
})

test('every metric key is present, null where the app has nothing', () => {
  const metrics = normaliseMetrics({ walkins: 4, rating: 'n/a' })
  assert.deepEqual(Object.keys(metrics).sort(), [...METRIC_KEYS].sort())
  assert.equal(metrics.walkins, 4)
  assert.equal(metrics.rating, null)
  assert.equal(metrics.attendance_pct, null)
})

test('the attendance tab is built from the central rows with the fetch time on each row', async () => {
  const source = row()
  const restore = stubFetch([source])
  try {
    assert.equal(centralConfigured(), true)
    const response = await liveTab('SysAttendanceDaily', tab('SysAttendanceDaily'))
    assert.ok(response)
    assert.equal(response!.headers.get('x-source'), 'central:geo-attendance')
    const [header, line] = (await response!.text()).split('\n')
    assert.equal(header, 'date_ist,outlet,staff_total,present,absent,late,half_day,suspicious_pending,on_leave,managers_present,captured_at_ist')
    assert.match(line, new RegExp(`^2026-12-20,Kampai,19,11,8,,,,,,${istDay(source.fetched_at)} \\d\\d:\\d\\d IST$`))
  } finally {
    restore()
  }
})

test('the workbook never supplies absent, and only fills dates central has no row for', async () => {
  const source = row({}, { staff_present: 10, staff_total: 19, staff_absent: null })
  const csv = [
    'date_ist,outlet,staff_total,present,absent,late,half_day,captured_at_ist',
    '2026-12-20,Kampai,19,10,9,,,2026-12-20 20:30 IST',
    '2026-12-19,Kampai,19,10,9,,,2026-12-19 20:30 IST',
  ].join('\n')
  const original = globalThis.fetch
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input)
    if (url.includes('/rest/v1/central_daily_metrics')) return new Response(JSON.stringify([source]), { headers: { 'content-type': 'application/json' } })
    return new Response(csv, { headers: { 'content-type': 'text/csv' } })
  }) as typeof fetch
  try {
    const response = await liveTab('SysAttendanceDaily', tab('SysAttendanceDaily'))
    const lines = (await response!.text()).split('\n')
    const centralDay = lines.find((l) => l.startsWith('2026-12-20,Kampai'))!
    // Central owns this date: the workbook's subtracted 9 must not appear, and central's stamp stays.
    assert.match(centralDay, /^2026-12-20,Kampai,19,10,,,,,,/)
    assert.ok(!centralDay.includes(',9,'))
    // A date central has no row for comes through from the workbook, still without its absent.
    const workbookDay = lines.find((l) => l.startsWith('2026-12-19,Kampai'))!
    assert.match(workbookDay, /^2026-12-19,Kampai,19,10,/)
  } finally {
    globalThis.fetch = original
  }
})

test('the walk-in source split rides along even on a date central owns', async () => {
  const source = { ...row(), system: 'walk-in-leads', metrics: { ...row().metrics, walkins: 41, walkin_guests: 96, repeat_guests: 11 } }
  const csv = [
    'date_ist,outlet,guests,pax_total,repeat_guests,src_walkin,src_district,src_eazydiner,src_dineout,src_other,captured_at_ist',
    '2026-12-20,Kampai,40,90,10,3,1,2,0,4,2026-12-20 20:30 IST',
  ].join('\n')
  const original = globalThis.fetch
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input)
    if (url.includes('/rest/v1/central_daily_metrics')) return new Response(JSON.stringify([source]), { headers: { 'content-type': 'application/json' } })
    return new Response(csv, { headers: { 'content-type': 'text/csv' } })
  }) as typeof fetch
  try {
    const response = await liveTab('SysWalkinDaily', tab('SysWalkinDaily'))
    const line = (await response!.text()).split('\n').find((l) => l.startsWith('2026-12-20,Kampai'))!
    // Central's counts win; the source split, which central has none of, comes from the workbook.
    assert.match(line, /^2026-12-20,Kampai,41,96,11,3,1,2,0,4,/)
  } finally {
    globalThis.fetch = original
  }
})

test('a tab with nothing in the central table falls back to the workbook', async () => {
  const restore = stubFetch([])
  try {
    assert.equal(await liveTab('SysServiceDaily', tab('SysServiceDaily')), null)
  } finally {
    restore()
  }
})

test('a stale row says how old it is instead of turning into a zero', async () => {
  const restore = stubFetch([row({ fetched_at: new Date(Date.now() - 5 * 3600 * 1000).toISOString() }, { staff_present: 7, staff_total: 9, staff_absent: null })])
  try {
    const response = await liveTab('SysAttendanceDaily', tab('SysAttendanceDaily'))
    const line = (await response!.text()).split('\n')[1]
    // Absent is the portal's figure or blank: a row without it must not be filled in by subtraction.
    assert.match(line, /,9,7,,,,,,.*\(5h old\)$/)
  } finally {
    restore()
  }
})

test('the walk-in tab takes its counts from the contract and leaves the source split blank', async () => {
  const source = { ...row(), system: 'walk-in-leads', metrics: { ...row().metrics, walkins: 41, walkin_guests: 96, repeat_guests: 11 } }
  const restore = stubFetch([source])
  try {
    const response = await liveTab('SysWalkinDaily', tab('SysWalkinDaily'))
    const line = (await response!.text()).split('\n')[1]
    assert.match(line, new RegExp(`^2026-12-20,Kampai,41,96,11,,,,,,${istDay(source.fetched_at)} \\d\\d:\\d\\d IST$`))
  } finally {
    restore()
  }
})

test('an unconfigured central project leaves every tab on the workbook', async () => {
  const url = process.env.CENTRAL_SUPABASE_URL
  const key = process.env.CENTRAL_SUPABASE_KEY
  delete process.env.CENTRAL_SUPABASE_URL
  delete process.env.CENTRAL_SUPABASE_KEY
  try {
    assert.equal(centralConfigured(), false)
    assert.equal(await liveTab('SysAttendanceDaily', tab('SysAttendanceDaily')), null)
  } finally {
    process.env.CENTRAL_SUPABASE_URL = url
    process.env.CENTRAL_SUPABASE_KEY = key
  }
})
