import assert from 'node:assert/strict'
import test from 'node:test'

import {
  isAuthorizedSyncRequest,
  mapGoogleResults,
  mapInstagramResults,
  mergeMarketingSnapshots,
} from '../supabase/functions/_shared/marketing.ts'

test('authorizes sync only with an exact non-empty secret', () => {
  assert.equal(isAuthorizedSyncRequest(undefined, 'expected'), false)
  assert.equal(isAuthorizedSyncRequest('', 'expected'), false)
  assert.equal(isAuthorizedSyncRequest('wrong', 'expected'), false)
  assert.equal(isAuthorizedSyncRequest('expected', ''), false)
  assert.equal(isAuthorizedSyncRequest('expected', 'expected'), true)
})

const instagramRows = [
  {
    username: 'experiencebasque',
    followersCount: 8700,
    followsCount: 60,
    postsCount: 571,
    profilePicUrlHD: 'https://example.com/basque.jpg',
    biography: 'Basque',
  },
  {
    username: 'experiencekampai',
    followersCount: 9255,
    followsCount: 116,
    postsCount: 1798,
    profilePicUrlHD: 'https://example.com/kampai.jpg',
    biography: 'Kampai',
  },
  {
    username: 'theembassyindia',
    followersCount: 2692,
    followsCount: 114,
    postsCount: 311,
    profilePicUrlHD: 'https://example.com/embassy-restaurant.jpg',
    biography: 'The Embassy Restaurant',
  },
  {
    username: 'the_embassycatering',
    followersCount: 7086,
    followsCount: 22,
    postsCount: 334,
    profilePicUrlHD: 'https://example.com/embassy-catering.jpg',
    biography: 'The Embassy Catering',
  },
]

const googleRows = [
  {
    searchString: 'Basque Malsi Dehradun',
    title: 'Basque',
    totalScore: 4.6,
    reviewsCount: 812,
    url: 'https://maps.google.com/?cid=1',
    address: 'Malsi, Dehradun, Uttarakhand',
  },
  {
    searchString: 'Kampai Worldmark 1 Aerocity New Delhi',
    title: 'Kampai',
    totalScore: 4.5,
    reviewsCount: 2150,
    url: 'https://maps.google.com/?cid=2',
    address: 'Worldmark 1, Aerocity, New Delhi',
  },
  {
    searchString: 'The Embassy Restaurant Connaught Place New Delhi',
    title: 'The Embassy Restaurant',
    totalScore: 4.2,
    reviewsCount: 4980,
    url: 'https://maps.google.com/?cid=3',
    address: 'Connaught Place, New Delhi',
  },
  {
    searchString: 'The Embassy Catering Okhla Phase 1 New Delhi',
    title: 'The Embassy Catering',
    totalScore: 4.8,
    reviewsCount: 96,
    url: 'https://maps.google.com/?cid=4',
    address: 'Okhla Phase 1, New Delhi',
  },
]

test('maps all four configured Instagram profiles', () => {
  const result = mapInstagramResults(instagramRows)

  assert.equal(result.basque?.followers, 8700)
  assert.equal(result.kampai?.posts, 1798)
  assert.equal(result.embassyR?.following, 114)
  assert.equal(result.embassyC?.followers, 7086)
})

test('maps all four configured Google listings', () => {
  const result = mapGoogleResults(googleRows)

  assert.equal(result.basque?.rating, 4.6)
  assert.equal(result.kampai?.reviewCount, 2150)
  assert.equal(result.embassyR?.title, 'The Embassy Restaurant')
  assert.equal(result.embassyC?.rating, 4.8)
})

test('rejects a Google result whose identity tokens do not match', () => {
  const result = mapGoogleResults([
    {
      ...googleRows[2],
      title: 'Embassy of Italy',
    },
  ])

  assert.equal(result.embassyR, undefined)
})

test('merges only complete company snapshots', () => {
  const instagram = mapInstagramResults(instagramRows)
  const google = mapGoogleResults(googleRows.slice(0, 3))
  const merged = mergeMarketingSnapshots(instagram, google, '2026-09-21T00:30:00.000Z')

  assert.deepEqual(merged.map((row) => row.company_id), ['basque', 'kampai', 'embassyR'])
  assert.equal(merged[0].refreshed_at, '2026-09-21T00:30:00.000Z')
})
