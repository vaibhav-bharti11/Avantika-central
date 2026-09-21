import type { CompanyId } from '../data/types'

export interface MarketingMetric {
  companyId: CompanyId
  instagramUsername: string
  instagramFollowers: number
  instagramFollowing: number
  instagramPosts: number
  instagramProfilePictureUrl: string
  instagramBiography: string
  googleTitle: string
  googleRating: number
  googleReviewCount: number
  googleMapsUrl: string
  refreshedAt: string
}

export type MarketingDataByCompany = Partial<Record<CompanyId, MarketingMetric>>

const COMPANY_IDS = new Set<CompanyId>(['basque', 'kampai', 'embassyR', 'embassyC'])
const FRESHNESS_WINDOW_MS = 36 * 60 * 60 * 1000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : undefined
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function normalizeRow(value: unknown): MarketingMetric | undefined {
  if (!isRecord(value) || !COMPANY_IDS.has(value.company_id as CompanyId)) return undefined

  const instagramUsername = stringValue(value.instagram_username)
  const instagramFollowers = finiteNumber(value.instagram_followers)
  const instagramFollowing = finiteNumber(value.instagram_following)
  const instagramPosts = finiteNumber(value.instagram_posts)
  const instagramProfilePictureUrl = stringValue(value.instagram_profile_picture_url)
  const instagramBiography = stringValue(value.instagram_biography)
  const googleTitle = stringValue(value.google_title)
  const googleRating = finiteNumber(value.google_rating)
  const googleReviewCount = finiteNumber(value.google_review_count)
  const googleMapsUrl = stringValue(value.google_maps_url)
  const refreshedAt = stringValue(value.refreshed_at)

  if (
    instagramUsername === undefined ||
    instagramFollowers === undefined ||
    instagramFollowing === undefined ||
    instagramPosts === undefined ||
    instagramProfilePictureUrl === undefined ||
    instagramBiography === undefined ||
    googleTitle === undefined ||
    googleRating === undefined ||
    googleReviewCount === undefined ||
    googleMapsUrl === undefined ||
    refreshedAt === undefined ||
    !Number.isFinite(Date.parse(refreshedAt))
  ) {
    return undefined
  }

  return {
    companyId: value.company_id as CompanyId,
    instagramUsername,
    instagramFollowers,
    instagramFollowing,
    instagramPosts,
    instagramProfilePictureUrl,
    instagramBiography,
    googleTitle,
    googleRating,
    googleReviewCount,
    googleMapsUrl,
    refreshedAt,
  }
}

export function normalizeMarketingRows(value: unknown): MarketingDataByCompany {
  if (!Array.isArray(value)) return {}

  return value.reduce<MarketingDataByCompany>((result, row) => {
    const metric = normalizeRow(row)
    if (metric) result[metric.companyId] = metric
    return result
  }, {})
}

export function isMarketingMetricFresh(
  metric: Pick<MarketingMetric, 'refreshedAt'>,
  now = Date.now(),
): boolean {
  const refreshedAt = Date.parse(metric.refreshedAt)
  const age = now - refreshedAt
  return Number.isFinite(refreshedAt) && age >= 0 && age <= FRESHNESS_WINDOW_MS
}

export function selectFollowerCount(
  live: Pick<MarketingMetric, 'instagramFollowers'> | undefined,
  fallback: number,
): number {
  return live?.instagramFollowers ?? fallback
}

export async function fetchMarketingData(
  url: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<MarketingDataByCompany> {
  const response = await fetchImpl(url, { headers: { accept: 'application/json' } })
  if (!response.ok) {
    throw new Error(`Marketing data request failed with ${response.status}`)
  }
  return normalizeMarketingRows(await response.json())
}
