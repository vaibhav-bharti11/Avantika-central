import assert from 'node:assert/strict'
import test from 'node:test'
import { validateTarget, validateLimit, sameOrigin, headerOk } from '../netlify/functions/_targets.mjs'

const now = new Date('2026-12-04T05:00:00Z')
const ok = { outlet_id: '457505', month: '2026-12', target_net_sales: 2500000 }

test('accepts a clean target and builds the row', () => {
  const v = validateTarget(ok, now)
  assert.equal(v.ok, true)
  assert.deepEqual(v.row.slice(0, 3), ['457505', '2026-12', '2500000'])
  assert.match(v.row[3], /^2026-12-04T\d\d:\d\d:\d\d\+05:30$/)
})

test('rejects unknown outlet, bad month, out of range month, formulas and bad amounts', () => {
  for (const bad of [
    { ...ok, outlet_id: '999' },
    { ...ok, outlet_id: '150385 ' },
    { ...ok, month: '2026-13' },
    { ...ok, month: '2025-01' },
    { ...ok, month: '2028-01' },
    { ...ok, target_net_sales: '=HYPERLINK("x")' },
    { ...ok, target_net_sales: -5 },
    { ...ok, target_net_sales: 5 },
    { ...ok, target_net_sales: 1.5 },
    { ...ok, target_net_sales: 1e12 },
    { ...ok, target_net_sales: '1e6' },
    null,
  ]) assert.equal(validateTarget(bad as never, now).ok, false, JSON.stringify(bad))
  assert.equal(validateTarget({ ...ok, target_net_sales: '2500000' }, now).ok, true)
})

test('origin must match the request host and must be present', () => {
  const mk = (origin?: string) => new Request('https://avantikacentral.netlify.app/api/target', { method: 'POST', headers: origin ? { origin } : {} })
  assert.equal(sameOrigin(mk('https://avantikacentral.netlify.app')), true)
  assert.equal(sameOrigin(mk('https://evil.example')), false)
  assert.equal(sameOrigin(mk()), false)
})

test('header check refuses a changed layout', () => {
  assert.equal(headerOk([['outlet_id', 'month', 'target_net_sales', 'set_at']]), true)
  assert.equal(headerOk([['month', 'outlet_id', 'target_net_sales', 'set_at']]), false)
  assert.equal(headerOk(undefined), false)
})

test('limit values are digits only and stay inside their bounds', () => {
  assert.equal(validateLimit({ key: 'min_apc', value: 1200 }, now).ok, true)
  assert.equal(validateLimit({ key: 'min_apc', value: '1200' }, now).row[0], 'min_apc')
  assert.equal(validateLimit({ key: 'min_google_rating', value: '4.25' }, now).ok, true)
  assert.equal(validateLimit({ key: 'min_google_rating', value: '4.256' }, now).ok, false)
  assert.equal(validateLimit({ key: 'max_missed_reports_7d', value: 0 }, now).ok, true)
  assert.equal(validateLimit({ key: 'min_apc', value: 0 }, now).ok, false)
  assert.equal(validateLimit({ key: 'min_apc', value: '=1+1' }, now).ok, false)
  assert.equal(validateLimit({ key: 'sales_drop_pct', value: 10 }, now).ok, false)
  assert.equal(validateLimit({ key: 'min_apc', value: 999999 }, now).ok, false)
  assert.match(validateLimit({ key: 'min_apc', value: 1200 }, now).row[2], /^2026-12-04T\d\d:\d\d:\d\d\+05:30$/)
})
