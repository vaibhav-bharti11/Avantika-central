export type CompanyId = 'basque' | 'kampai' | 'embassyR' | 'embassyC'

export interface InstagramSnapshot {
  username: string
  followers: number
  following: number
  posts: number
  profilePictureUrl: string
  biography: string
}

export interface GoogleSnapshot {
  title: string
  rating: number
  reviewCount: number
  mapsUrl: string
}

export interface MarketingRow {
  company_id: CompanyId
  instagram_username: string
  instagram_followers: number
  instagram_following: number
  instagram_posts: number
  instagram_profile_picture_url: string
  instagram_biography: string
  google_title: string
  google_rating: number
  google_review_count: number
  google_maps_url: string
  refreshed_at: string
}

interface SourceConfig {
  instagram: string
  googleSearch: string
  googleTitleTokens: string[]
}

export const COMPANY_ORDER: CompanyId[] = ['basque', 'kampai', 'embassyR', 'embassyC']

export const SOURCE_CONFIG: Record<CompanyId, SourceConfig> = {
  basque: {
    instagram: 'experiencebasque',
    googleSearch: 'Basque Malsi Dehradun',
    googleTitleTokens: ['basque'],
  },
  kampai: {
    instagram: 'experiencekampai',
    googleSearch: 'Kampai Worldmark 1 Aerocity New Delhi',
    googleTitleTokens: ['kampai'],
  },
  embassyR: {
    instagram: 'theembassyindia',
    googleSearch: 'The Embassy Restaurant Connaught Place New Delhi',
    googleTitleTokens: ['embassy', 'restaurant'],
  },
  embassyC: {
    instagram: 'the_embassycatering',
    googleSearch: 'The Embassy Catering Okhla Phase 1 New Delhi',
    googleTitleTokens: ['embassy', 'catering'],
  },
}

export function isAuthorizedSyncRequest(
  provided: string | undefined,
  expected: string | undefined,
): boolean {
  return Boolean(provided && expected && provided === expected)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : undefined
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function mapInstagramResults(
  rows: unknown,
): Partial<Record<CompanyId, InstagramSnapshot>> {
  if (!Array.isArray(rows)) return {}

  const mapped: Partial<Record<CompanyId, InstagramSnapshot>> = {}
  for (const row of rows) {
    if (!isRecord(row) || typeof row.username !== 'string') continue

    const username = row.username.toLowerCase().replace(/^@/, '')
    const companyId = COMPANY_ORDER.find((id) => SOURCE_CONFIG[id].instagram === username)
    const followers = finiteNumber(row.followersCount)
    const following = finiteNumber(row.followsCount)
    const posts = finiteNumber(row.postsCount)
    const profilePicture = row.profilePicUrlHD ?? row.profilePicUrl

    if (
      !companyId ||
      followers === undefined ||
      following === undefined ||
      posts === undefined ||
      typeof profilePicture !== 'string' ||
      typeof row.biography !== 'string'
    ) {
      continue
    }

    mapped[companyId] = {
      username,
      followers,
      following,
      posts,
      profilePictureUrl: profilePicture,
      biography: row.biography,
    }
  }
  return mapped
}

export function mapGoogleResults(
  rows: unknown,
): Partial<Record<CompanyId, GoogleSnapshot>> {
  if (!Array.isArray(rows)) return {}

  const mapped: Partial<Record<CompanyId, GoogleSnapshot>> = {}
  for (const row of rows) {
    if (!isRecord(row) || typeof row.searchString !== 'string') continue

    const companyId = COMPANY_ORDER.find(
      (id) => SOURCE_CONFIG[id].googleSearch === row.searchString,
    )
    const rating = finiteNumber(row.totalScore)
    const reviewCount = finiteNumber(row.reviewsCount)

    if (
      !companyId ||
      typeof row.title !== 'string' ||
      typeof row.url !== 'string' ||
      rating === undefined ||
      reviewCount === undefined
    ) {
      continue
    }

    const normalizedTitle = normalizeText(row.title)
    if (!SOURCE_CONFIG[companyId].googleTitleTokens.every((token) => normalizedTitle.includes(token))) {
      continue
    }

    mapped[companyId] = {
      title: row.title,
      rating,
      reviewCount,
      mapsUrl: row.url,
    }
  }
  return mapped
}

export function mergeMarketingSnapshots(
  instagram: Partial<Record<CompanyId, InstagramSnapshot>>,
  google: Partial<Record<CompanyId, GoogleSnapshot>>,
  refreshedAt: string,
): MarketingRow[] {
  return COMPANY_ORDER.flatMap((companyId) => {
    const instagramMetric = instagram[companyId]
    const googleMetric = google[companyId]
    if (!instagramMetric || !googleMetric) return []

    return [{
      company_id: companyId,
      instagram_username: instagramMetric.username,
      instagram_followers: instagramMetric.followers,
      instagram_following: instagramMetric.following,
      instagram_posts: instagramMetric.posts,
      instagram_profile_picture_url: instagramMetric.profilePictureUrl,
      instagram_biography: instagramMetric.biography,
      google_title: googleMetric.title,
      google_rating: googleMetric.rating,
      google_review_count: googleMetric.reviewCount,
      google_maps_url: googleMetric.mapsUrl,
      refreshed_at: refreshedAt,
    }]
  })
}
