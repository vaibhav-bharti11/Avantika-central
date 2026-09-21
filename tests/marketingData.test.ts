import assert from 'node:assert/strict'
import test from 'node:test'

import {
  fetchMarketingData,
  isMarketingMetricFresh,
  normalizeMarketingRows,
  selectFollowerCount,
  type MarketingMetric,
} from '../src/services/marketingData.ts'

function metricFixture(refreshedAt: string): MarketingMetric {
  return {
    companyId: 'basque',
    instagramUsername: 'experiencebasque',
    instagramFollowers: 8700,
    instagramFollowing: 60,
    instagramPosts: 571,
    instagramProfilePictureUrl: 'https://example.com/basque.jpg',
    instagramBiography: 'Eat. Drink. Play.',
    googleTitle: 'Basque',
    googleRating: 4.6,
    googleReviewCount: 812,
    googleMapsUrl: 'https://maps.google.com/?cid=1',
    refreshedAt,
  }
}

test('normalizes valid rows and rejects unknown companies', () => {
  const result = normalizeMarketingRows([
    {
      company_id: 'basque',
      instagram_username: 'experiencebasque',
      instagram_followers: 8700,
      instagram_following: 60,
      instagram_posts: 571,
      instagram_profile_picture_url: 'https://example.com/basque.jpg',
      instagram_biography: 'Eat. Drink. Play.',
      google_title: 'Basque',
      google_rating: 4.6,
      google_review_count: 812,
      google_maps_url: 'https://maps.google.com/?cid=1',
      refreshed_at: '2026-09-21T00:30:00.000Z',
    },
    { company_id: 'unknown' },
  ])

  assert.equal(result.basque?.instagramFollowers, 8700)
  assert.equal(result.basque?.googleRating, 4.6)
  assert.equal(Object.keys(result).length, 1)
})

test('marks snapshots stale after 36 hours', () => {
  const metric = metricFixture('2026-09-20T00:00:00.000Z')
  assert.equal(isMarketingMetricFresh(metric, Date.parse('2026-09-21T11:59:59.000Z')), true)
  assert.equal(isMarketingMetricFresh(metric, Date.parse('2026-09-21T12:00:01.000Z')), false)
})

test('prefers a live follower count including zero', () => {
  assert.equal(selectFollowerCount({ instagramFollowers: 0 }, 1234), 0)
  assert.equal(selectFollowerCount(undefined, 1234), 1234)
})

test('throws before normalizing a failed response', async () => {
  const fakeFetch = async () => new Response('upstream failed', { status: 502 })

  await assert.rejects(
    fetchMarketingData('https://example.com/marketing-data', fakeFetch),
    /502/,
  )
})
