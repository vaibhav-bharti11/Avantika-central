import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCsv, parseCovers, withCovers, parseMarketing, parseFinance, summarize, periodFor, parseProfileDaily, parsePosts } from '../src/data/sheet.ts'

const mk = (ts: string) => [
  { business: 'Kampai', instagram_handle: '@experiencekampai', instagram_followers: '9604', instagram_posts: '1812', google_rating: '4.2', google_review_count: '578', captured_at_ist: ts },
]

test('marketing timestamp accepts Asia/Kolkata and IST', () => {
  for (const ts of ['2026-12-03 23:27 Asia/Kolkata', '2026-12-03 23:27:10 Asia/Kolkata', '2026-12-03 23:27 IST']) {
    const out = parseMarketing(mk(ts))
    assert.equal(out.kampai?.refreshedAt, '2026-12-03T17:57:' + (ts.includes(':10 ') ? '10' : '00') + '.000Z')
  }
  assert.throws(() => parseMarketing(mk('03/12/2026 11:27pm')))
})

test('csv parser handles quotes and rejects html', () => {
  assert.deepEqual(parseCsv('\uFEFF"a","b"\n"x,1","y ""q"""\n'), [{ a: 'x,1', b: 'y "q"' }])
  assert.throws(() => parseCsv('<html>'))
})

test('finance summary and periods', () => {
  const row = (d: string, partial = 'FALSE') => ({ outlet_id: '1', business_date: d, currency: 'INR', orders: '2', net_sales: '100', total_sales: '118', total_tax: '10', discount: '0', recorded_expenses: '0', is_partial_day: partial })
  const days = parseFinance([row('2026-12-02'), row('2026-12-03', 'TRUE')])
  const s = summarize(days, '1', 'today', '2026-12-03')
  assert.equal(s.totalSales, 118)
  assert.equal(s.chargesAndRounding, 8)
  assert.equal(s.complete, false)
  assert.equal(s.growthPct, null)
  assert.deepEqual(periodFor('this_month', '2026-12-03').start, '2026-12-01')
  assert.throws(() => parseFinance([row('2026-12-02'), row('2026-12-02')]))
})

test('parses profile rows by account alias and ignores bad rows', () => {
  const r = parseProfileDaily([
    { date_ist: '2026-10-21', account: 'Basque', followers: '8770', following: '63', posts_count: '593' },
    { date_ist: '2026-10-22', account: 'experiencebasque', followers: '8780', following: '63', posts_count: '594' },
    { date_ist: 'bad', account: 'Basque', followers: '1' },
    { date_ist: '2026-10-22', account: 'Nobody', followers: '5' },
  ] as never)
  assert.deepEqual(r.basque?.map((x) => x.followers), [8770, 8780])
})

test('parses old-schema posts with blank counts as undefined', () => {
  const p = parsePosts([
    { scraped_at: '2026-12-04 10:00 IST', account: 'Embassy', post_url: 'https://www.instagram.com/p/AAA/', type: 'post', likes: '', comments: '', reel_views: '' },
  ] as never)
  assert.equal(p[0].company, 'embassyR')
  assert.equal(p[0].likes, undefined)
})

test('partial-day flag is read case-insensitively, so "False" never counts as partial', () => {
  const row = (d: string, partial: string) => ({ outlet_id: '1', business_date: d, currency: 'INR', orders: '2', net_sales: '100', total_sales: '118', total_tax: '10', discount: '0', recorded_expenses: '0', is_partial_day: partial })
  // The sheet holds both spellings: 622 DailyRevenue rows and 536 FinanceDaily rows say "False".
  const days = parseFinance([
    row('2026-12-01', 'False'),
    row('2026-12-02', 'false'),
    row('2026-12-03', 'FALSE'),
    row('2026-12-04', '0'),
    row('2026-12-05', 'True'),
    row('2026-12-06', '1'),
  ])
  assert.deepEqual(days.map((d) => d.partial), [false, false, false, false, true, true])
  assert.equal(days.filter((d) => d.partial).length, 2)
  // Anything that is not a recognisable flag is an error rather than a silent false.
  assert.throws(() => parseFinance([row('2026-12-07', 'yes')]))
})

test('covers join to finance days from the pax column, and APC is net sales over guests', () => {
  const row = (d: string, net: string) => ({ outlet_id: '1', business_date: d, currency: 'INR', orders: '2', net_sales: net, total_sales: net, total_tax: '0', discount: '0', recorded_expenses: '0', is_partial_day: 'FALSE' })
  const days = withCovers(parseFinance([row('2026-12-02', '1000'), row('2026-12-03', '2000')]), parseCovers([
    { outlet_id: '1', business_date: '2026-12-02', pax: '4' },
    { outlet_id: '1', business_date: '2026-12-03', pax: '' },
    { outlet_id: '1', business_date: '2026-12-03', pax: '1.5' },
  ]))
  assert.equal(days[0].covers, 4)
  assert.equal(days[1].covers, null)
  const s = summarize(days, '1', { start: '2026-12-02', end: '2026-12-03', prevStart: '2026-11-30', prevEnd: '2026-12-01' }, '2026-12-03')
  // Only the day that carries a cover count goes in, on both sides of the division.
  assert.equal(s.covers, 4)
  assert.equal(s.coveredNet, 1000)
  assert.equal(s.coveredDays, 1)
  assert.equal(s.apc, 250)
  assert.equal(s.netSales, 3000)
})

test('APC is blank when covers are zero or missing, and never a zero', () => {
  const row = (d: string) => ({ outlet_id: '1', business_date: d, currency: 'INR', orders: '2', net_sales: '900', total_sales: '900', total_tax: '0', discount: '0', recorded_expenses: '0', is_partial_day: 'FALSE' })
  const zero = withCovers(parseFinance([row('2026-12-02')]), parseCovers([{ outlet_id: '1', business_date: '2026-12-02', pax: '0' }]))
  assert.equal(summarize(zero, '1', 'today', '2026-12-02').apc, null)
  const missing = parseFinance([row('2026-12-02')])
  assert.equal(summarize(missing, '1', 'today', '2026-12-02').covers, null)
  assert.equal(summarize(missing, '1', 'today', '2026-12-02').apc, null)
  // A covers tab that is absent leaves the day unknown rather than zero.
  assert.equal(withCovers(missing, new Map())[0].covers, null)
})
