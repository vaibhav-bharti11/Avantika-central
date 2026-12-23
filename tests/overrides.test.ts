import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NONE, addEdit, applyOverrides, spread } from '../src/data/overrides.ts'

const day = (date: string, netSales: number, totalSales: number) => ({ outletId: '1', date, netSales, totalSales, orders: 2, tax: 0, discount: 0, recordedExpenses: 0, partial: false, covers: null })
const days = [day('2026-12-01', 100, 110), day('2026-12-02', 300, 330)]
const channels = [{ outlet_id: '1', business_date: '2026-12-01', channel_metric: 'Dine In', unit: 'INR', value: '110' }]
const edit = (values: object, extra = {}) => addEdit(NONE, { outletId: '1', from: '2026-12-01', to: '2026-12-31', values, ...extra })

test('spread adds up exactly', () => {
  assert.equal(spread(10, [1, 1, 1], 1).reduce((a, b) => a + b, 0), 10)
  assert.deepEqual(spread(9, [0, 0, 0], 1), [3, 3, 3])
})

test('a gross total works out net, orders and channels; a typed field stays put', () => {
  const r = applyOverrides(days, channels, [], edit({ totalSales: 880 }))
  assert.deepEqual(r.days.map((d) => d.netSales), [200, 600])
  assert.deepEqual(r.days.map((d) => d.orders), [4, 4])
  assert.equal(Number(r.channels[0].value), 220)
  const kept = applyOverrides(days, channels, [], edit({ totalSales: 880, orders: 4 }))
  assert.deepEqual(kept.days.map((d) => d.orders), [2, 2])
})

test('a net total keeps the daily shape, moves gross in proportion and scales channels', () => {
  const r = applyOverrides(days, channels, [], edit({ netSales: 800 }))
  assert.deepEqual(r.days.map((d) => d.netSales), [200, 600])
  assert.deepEqual(r.days.map((d) => d.totalSales), [220, 660])
  assert.equal(Number(r.channels[0].value), 220)
  assert.equal(days[0].netSales, 100, 'the sheet rows are untouched')
})

test('covers reach every day, and an explicit channel figure wins', () => {
  const r = applyOverrides(days, channels, [], edit({ covers: 40, totalSales: 880 }, { channels: { 'Dine In': 500 } }))
  assert.deepEqual(r.days.map((d) => d.covers), [10, 30])
  assert.equal(Number(r.channels[0].value), 500)
})

test('a range with no rows gets one, and no edits returns the same data', () => {
  const r = applyOverrides(days, [], [], addEdit(NONE, { outletId: '1', from: '2026-12-09', to: '2026-12-09', values: { netSales: 50 } }))
  assert.equal(r.days.at(-1)!.netSales, 50)
  assert.equal(applyOverrides(days, channels, [], NONE).days, days)
})
