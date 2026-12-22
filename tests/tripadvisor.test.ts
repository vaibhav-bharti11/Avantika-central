import assert from 'node:assert/strict'
import test from 'node:test'
import { parseTripAdvisor } from '../src/data/tripadvisor.ts'

test('a rated listing keeps its count and its ranking', () => {
  const out = parseTripAdvisor([{
    date_ist: '2026-12-23', business: 'Kampai Aerocity', outlet_id: '457505',
    tripadvisor_url: 'https://www.tripadvisor.in/Restaurant_Review-g304551-d15421142-Reviews-Kampai-New_Delhi.html',
    rating: '4.5', review_count: '47', ranking: '#355 of 9,534 Restaurants', captured_local: '2026-12-23 03:06 Asia/Kolkata',
  }])
  assert.equal(out.kampai!.rating, 4.5)
  assert.equal(out.kampai!.count, 47)
  assert.equal(out.kampai!.ranking, '#355 of 9,534 Restaurants')
})

test('a listing with no score keeps its count and leaves the rating blank', () => {
  const out = parseTripAdvisor([{
    date_ist: '2026-12-23', business: 'Basque Malsi, Dehradun', outlet_id: '150385',
    tripadvisor_url: 'https://www.tripadvisor.in/Restaurant_Review-g297687-d27530665-Reviews-Basque-Dehradun.html',
    rating: '', review_count: '1', ranking: '', captured_local: '2026-12-23 03:06 Asia/Kolkata',
  }])
  assert.equal(out.basque!.rating, null)
  assert.equal(out.basque!.count, 1)
  assert.equal(out.basque!.ranking, '')
})

test('an outlet with no listing has no row at all, and other listings stay out', () => {
  const out = parseTripAdvisor([
    { date_ist: '2026-12-23', business: 'Kampai Aerocity', outlet_id: '457505', rating: '4.5', review_count: '47' },
    { date_ist: '2026-12-23', business: 'Somewhere else', outlet_id: '', rating: '4.9', review_count: '2' },
  ])
  assert.equal(out.elan, undefined)
  assert.equal(out.vasantkunj, undefined)
  assert.deepEqual(Object.keys(out), ['kampai'])
})
