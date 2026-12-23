import assert from 'node:assert/strict'
import test from 'node:test'
import { normaliseLeadsSnapshot, leadRowFor, leadValue, sharePct, sourceSplit } from '../src/data/leadsCentral.ts'
import { spendAgainstSales, MARKETING_SPEND_PCT } from '../src/data/marketing.ts'

const snapshot = {
  ok: true,
  contract: 2,
  from: '2026-12-01',
  to: '2026-12-22',
  generatedAt: '2026-12-22T20:00:00+05:30',
  days: [{ date: '2026-12-20', outlet: 'Kampai', metrics: { walkins: 15 } }],
  totals: [
    { outlet: 'Kampai', metrics: { customer_numbers_collected: 122, repeat_customers: 1, loyalty_members_complete: 1, source_walkin: 79, source_eazydiner: 11 } },
    { outlet: 'Embassy Elan', metrics: { customer_numbers_collected: 40 } },
  ],
  group: { outlet: 'All', metrics: { customer_numbers_collected: 482, repeat_customers: 3, loyalty_members_total: 285, loyalty_members_complete: 2 } },
}

test('reads the snapshot without inventing a figure', () => {
  const s = normaliseLeadsSnapshot(snapshot)!
  assert.equal(s.contract, 2)
  assert.equal(leadValue(leadRowFor(s, 'kampai'), 'customer_numbers_collected'), 122)
  assert.equal(leadValue(leadRowFor(s, 'elan'), 'customer_numbers_collected'), 40)
  // A company figure comes from the group row, never from adding the outlets up.
  assert.equal(leadValue(leadRowFor(s, 'all'), 'customer_numbers_collected'), 482)
  // A key the app does not send is null, not zero.
  assert.equal(leadValue(leadRowFor(s, 'kampai'), 'source_zomato'), null)
  assert.equal(leadValue(leadRowFor(s, 'vasantkunj'), 'customer_numbers_collected'), null)
})

test('contract 1 and junk are refused rather than half-read', () => {
  assert.equal(normaliseLeadsSnapshot({ ok: false }), null)
  assert.equal(normaliseLeadsSnapshot(null), null)
  assert.equal(normaliseLeadsSnapshot({ ok: true }), null)
  const v1 = normaliseLeadsSnapshot({ ok: true, totals: [{ outlet: 'Basque', metrics: { walkins: 3 } }] })!
  assert.equal(v1.contract, 1)
  assert.equal(v1.group, null)
  assert.equal(leadValue(leadRowFor(v1, 'all'), 'walkins'), null)
})

test('sources keep their own buckets and a share of nothing stays null', () => {
  const s = normaliseLeadsSnapshot(snapshot)!
  const split = sourceSplit(leadRowFor(s, 'kampai'))
  assert.equal(split.length, 9)
  assert.equal(split.find((x) => x.label === 'Walk-in')!.count, 79)
  assert.equal(sharePct(1, 0), null)
  assert.equal(sharePct(null, 10), null)
  assert.equal(sharePct(1, 4), 25)
})

test('the 3% bar needs both a spend figure and sales', () => {
  assert.equal(spendAgainstSales(null, 1000000), null)
  assert.equal(spendAgainstSales(20000, null), null)
  assert.equal(spendAgainstSales(20000, 0), null)
  const under = spendAgainstSales(20000, 1000000)!
  assert.equal(under.pct, 2)
  assert.equal(under.crossed, false)
  assert.equal(under.at, (MARKETING_SPEND_PCT * 1000000) / 100)
  assert.equal(spendAgainstSales(30000, 1000000)!.crossed, true)
})

test('a guest on two days counts as two visits, and one check-in of three adds three', async () => {
  const { sumDays, normaliseLeadsSnapshot: norm } = await import('../src/data/leadsCentral.ts')
  // Same person, same outlet, two dates: the app's daily guests are visits, so the window adds up to 2,
  // not 1. Nothing in the payload says it is one person, and nothing here pretends it does.
  const twice = norm({
    ok: true, contract: 1, from: '2026-12-01', to: '2026-12-03', generatedAt: '',
    days: [
      { date: '2026-12-01', outlet: 'Kampai', metrics: { walkins: 1, walkin_guests: 1 } },
      { date: '2026-12-02', outlet: 'Kampai', metrics: { walkins: 1, walkin_guests: 1 } },
    ],
    totals: [{ outlet: 'Kampai', metrics: {} }], group: null,
  })!
  assert.equal(sumDays(twice, 'kampai', 'walkin_guests'), 2)
  assert.equal(sumDays(twice, 'kampai', 'walkins'), 2)

  // One check-in that brought three guests is three visits on that day, not one.
  const party = norm({
    ok: true, contract: 1, from: '2026-12-01', to: '2026-12-03', generatedAt: '',
    days: [{ date: '2026-12-01', outlet: 'Kampai', metrics: { walkins: 1, walkin_guests: 3, repeat_guests: 0 } }],
    totals: [{ outlet: 'Kampai', metrics: {} }], group: null,
  })!
  assert.equal(sumDays(party, 'kampai', 'walkin_guests'), 3)
  assert.equal(sumDays(party, 'kampai', 'walkins'), 1)

  // And a day that reports nothing is not a zero added to the sum.
  const gap = norm({
    ok: true, contract: 1, from: '2026-12-01', to: '2026-12-03', generatedAt: '',
    days: [
      { date: '2026-12-01', outlet: 'Kampai', metrics: { walkin_guests: 2 } },
      { date: '2026-12-02', outlet: 'Kampai', metrics: { rating: 4 } },
    ],
    totals: [{ outlet: 'Kampai', metrics: {} }], group: null,
  })!
  assert.equal(sumDays(gap, 'kampai', 'walkin_guests'), 2)
})

test('a figure the totals row carries is used, and one it leaves null comes from the day rows', () => {
  const s = normaliseLeadsSnapshot({
    ok: true, contract: 1, from: '2026-12-01', to: '2026-12-23', generatedAt: '',
    days: [
      { date: '2026-12-02', outlet: 'Basque', metrics: { walkins: 3, walkin_guests: 6, customer_numbers_collected: 3, repeat_guests: 0, loyalty_members_total: 4 } },
      { date: '2026-12-19', outlet: 'Basque', metrics: { walkins: 8, walkin_guests: 21, customer_numbers_collected: 8, loyalty_members_total: 23 } },
      { date: '2026-12-19', outlet: 'Kampai', metrics: { walkins: 5, walkin_guests: 12 } },
    ],
    // The app's real shape: the totals row carries the customer numbers and nothing else for these outlets.
    totals: [
      { outlet: 'Basque', metrics: { customer_numbers_collected: 11, customer_numbers_collected_running: 59 } },
      { outlet: 'Embassy Elan', metrics: {} },
    ],
    group: { outlet: 'All', metrics: { customer_numbers_collected: 11 } },
  })!
  const basque = leadRowFor(s, 'basque')!
  // A figure the totals row carries is used as it stands, not replaced by the sum of the days.
  assert.equal(leadValue(basque, 'customer_numbers_collected'), 11)
  // A key the totals row leaves null is summed from the day rows rather than showing nothing.
  assert.equal(leadValue(basque, 'walkins'), 11)
  assert.equal(leadValue(basque, 'walkin_guests'), 27)
  // A running total is an as-of figure and is never summed into a made-up number.
  assert.equal(leadValue(basque, 'loyalty_members_total'), null)
  assert.equal(leadValue(basque, 'customer_numbers_collected_running'), 59)
  // The same fallback answers for the whole group, from every outlet's day rows.
  assert.equal(leadValue(leadRowFor(s, 'all'), 'walkins'), 16)
  // Repeat customers is the app's repeat guests, so it reads the day rows too instead of showing nothing.
  assert.equal(leadValue(basque, 'repeat_customers'), 0)
  // No day rows for this outlet and nothing on its totals row stays null: never an invented zero.
  assert.equal(leadValue(leadRowFor(s, 'elan'), 'walkins'), null)
  // No row at all is still no row.
  assert.equal(leadRowFor(s, 'vasantkunj'), null)
})
