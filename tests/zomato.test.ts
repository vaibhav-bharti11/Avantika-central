import assert from 'node:assert/strict'
import test from 'node:test'
import { parseZomato } from '../src/data/zomato.ts'

const row = (over: Record<string, string> = {}) => ({
  date_ist: '2026-12-23', business: 'Kampai Aerocity', outlet_id: '457505',
  zomato_url: 'https://www.zomato.com/ncr/kampai-aerocity-new-delhi',
  dining_rating: '4.8', dining_count: '1694', delivery_rating: '4.1', delivery_count: '261',
  captured_local: '2026-12-23 03:02 Asia/Kolkata', ...over,
})

test('the newest reading per outlet wins, with dining and delivery kept apart', () => {
  const out = parseZomato([
    row({ date_ist: '2026-12-22', dining_rating: '4.7', dining_count: '1600' }),
    row(),
    row({ outlet_id: '150385', business: 'Basque Malsi', dining_rating: '4.3', dining_count: '926', delivery_rating: '3.9', delivery_count: '95' }),
  ])
  assert.equal(out.kampai!.dining.rating, 4.8)
  assert.equal(out.kampai!.dining.count, 1694)
  assert.equal(out.kampai!.delivery.rating, 4.1)
  assert.equal(out.basque!.delivery.rating, 3.9)
  assert.equal(out.kampai!.url, 'https://www.zomato.com/ncr/kampai-aerocity-new-delhi')
})

test('listings that are not one of the four outlets stay out', () => {
  const out = parseZomato([
    row({ outlet_id: '', business: 'Embassy Connaught Place (not one of the four)', dining_rating: '4', dining_count: '2215' }),
    row({ outlet_id: '', business: 'Kampai Vasant Kunj, delivery only', dining_rating: '', dining_count: '0', delivery_rating: '4.2', delivery_count: '196' }),
  ])
  assert.deepEqual(Object.keys(out), [])
})

test('a rating with no count is blank, never a zero', () => {
  const out = parseZomato([row({ dining_rating: '', dining_count: '0', delivery_rating: '4.1', delivery_count: '' })])
  assert.equal(out.kampai!.dining.rating, null)
  assert.equal(out.kampai!.dining.count, 0)
  assert.equal(out.kampai!.delivery.rating, null)
})
