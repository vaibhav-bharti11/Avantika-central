import assert from 'node:assert/strict'
import test from 'node:test'
import { marginAfterPurchases, priceMovers, pacing, buildAlerts, dayEndGaps, parseThresholds } from '../src/data/founder.ts'

const day = (date: string, net: number, partial = false) => ({ outletId: '1', date, netSales: net, totalSales: net, orders: 1, tax: 0, discount: 0, recordedExpenses: 0, partial })

test('margin uses saved invoices over the purchase window and flags partial days', () => {
  const p = [
    { outlet_id: '1', invoice_date: '2026-10-01', total_amount: '100', status: 'Saved' },
    { outlet_id: '1', invoice_date: '2026-10-02', total_amount: '50', status: 'Cancelled' },
    { outlet_id: '1', invoice_date: '2026-10-03', total_amount: '100', status: 'Saved' },
  ]
  const r = marginAfterPurchases(p, [day('2026-10-01', 300), day('2026-10-02', 300), day('2026-10-03', 400, true)], '1')!
  assert.equal(r.purchases, 200)
  assert.equal(r.netSales, 1000)
  assert.equal(r.cancelledSkipped, 1)
  assert.equal(r.partialDays, 1)
  assert.equal(r.coverageOk, false)
  assert.equal(marginAfterPurchases(p, [], '9'), null)
})

test('price movers need two dates and a big enough move', () => {
  const l = (d: string, price: string) => ({ outlet_id: '1', material_name: 'Butter', unit: 'Kg', invoice_date: d, unit_price: price, purchase_status: 'Saved' })
  assert.equal(priceMovers([l('2026-10-01', '100'), l('2026-10-09', '125')], '1')[0].pct, 25)
  assert.equal(priceMovers([l('2026-10-01', '100'), l('2026-10-09', '105')], '1').length, 0)
  assert.equal(priceMovers([l('2026-10-01', '100')], '1').length, 0)
})

test('pacing is empty without a target and computes run-rate with one', () => {
  const d = [day('2026-12-01', 100), day('2026-12-02', 100)]
  assert.equal(pacing([], d, '1', '2026-12-02'), null)
  const p = pacing([{ outlet_id: '1', month: '2026-12', target_net_sales: '3100' }], d, '1', '2026-12-02')!
  assert.equal(p.runRate, 3100)
  assert.equal(p.paceTargetToDate, 200)
  assert.equal(p.vsPacePct, 0)
})

test('threshold alerts only fire when a limit is set; stale data always flagged', () => {
  const base = { outletId: '1', days: [day('2026-11-01', 100)], today: '2026-12-04', ratings: [{ listing: 'X', latest: 3.9, count: 1, date: '', first: 4, firstDate: '', weekAgo: null, countWeekAgo: null, series: [] }], attendance: [], service: [], margin: null, pay: null }
  const none = buildAlerts({ ...base, thresholds: {} })
  assert.ok(none.some((a) => a.key === 'stale-finance'))
  assert.ok(!none.some((a) => a.key.startsWith('rating')))
  assert.ok(buildAlerts({ ...base, thresholds: { min_google_rating: 4 } }).some((a) => a.key.startsWith('rating')))
  assert.deepEqual(parseThresholds([{ key: 'bogus', value: '1' }, { key: 'max_absent_pct', value: '20' }]), { max_absent_pct: 20 })
})

test('day-end gaps skip blank totals and partial days', () => {
  const g = dayEndGaps([
    { outlet_id: '1', created_date: '2026-10-01', reported_total: '110' },
    { outlet_id: '1', created_date: '2026-10-02', reported_total: '' },
  ], [day('2026-10-01', 100)], '1')
  assert.equal(g.compared, 1)
  assert.equal(g.blank, 1)
  assert.equal(g.gaps.length, 1)
})

test('newest target row for a month wins', () => {
  const d = [day('2026-12-01', 100)]
  const t = [
    { outlet_id: '1', month: '2026-12', target_net_sales: '1000', set_at: '2026-12-01T10:00:00+05:30' },
    { outlet_id: '1', month: '2026-12', target_net_sales: '2000', set_at: '2026-12-02T10:00:00+05:30' },
  ]
  assert.equal(pacing(t, d, '1', '2026-12-02')!.target, 2000)
})
