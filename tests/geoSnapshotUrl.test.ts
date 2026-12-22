import assert from 'node:assert/strict'
import test from 'node:test'
import { geoSnapshotUrl } from '../netlify/functions/_live.mjs'

// The geo app mounts the snapshot route under /api. A base without it was the whole reason the
// attendance names came back 502 upstream while the collector, whose URL carries the path, worked.
test('the geo snapshot URL carries the /api mount the app actually serves', () => {
  process.env.CENTRAL_GEO_URL = 'https://api-production-3340.up.railway.app'
  assert.equal(
    geoSnapshotUrl('2026-12-01', '2026-12-22'),
    'https://api-production-3340.up.railway.app/api/central/snapshot?from=2026-12-01&to=2026-12-22',
  )
})

test('a base that already ends in /api is not doubled', () => {
  process.env.CENTRAL_GEO_URL = 'https://api-production-3340.up.railway.app/api'
  assert.equal(
    geoSnapshotUrl('2026-12-01', '2026-12-02'),
    'https://api-production-3340.up.railway.app/api/central/snapshot?from=2026-12-01&to=2026-12-02',
  )
})

test('a trailing slash on the base does not produce a double slash', () => {
  process.env.CENTRAL_GEO_URL = 'https://example.up.railway.app/'
  assert.equal(
    geoSnapshotUrl('2026-12-01', '2026-12-02'),
    'https://example.up.railway.app/api/central/snapshot?from=2026-12-01&to=2026-12-02',
  )
})
