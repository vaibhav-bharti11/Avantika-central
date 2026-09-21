export type Direction = 'up' | 'down'
export type AlertTag = 'leak' | 'watch' | 'win'
export type MixColor = 'sage' | 'crim' | ''

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | 'this_month'
  | 'prev_month'
  | '90d'

export type CompanyId = 'basque' | 'kampai' | 'embassyR' | 'embassyC'

export interface CompanyMeta {
  id: CompanyId
  name: string
  type: string
  city: string
  logoText: string
  instagramUsername: string
  instagramUrl: string
  health: number
  alerts: number
  targetMonthlyRevenue: number
  brandAccent: string
  description: string
  lastSyncTime: string
}

export interface DailyBusinessMetric {
  date: string // YYYY-MM-DD
  revenue: number
  orders: number
  avgOrderValue: number
  covers?: number
  aggregatorSharePct?: number
  foodCostPct?: number
  avgPrepTimeMin?: number
  cancelledOrdersCount?: number
  loyaltySignups?: number
}

export interface InstagramDailyMetric {
  date: string // YYYY-MM-DD
  totalFollowers: number
  followersGained: number
  followersLost: number
  netFollowers: number
  totalReach: number
  reachFollowers: number
  reachNonFollowers: number
  organicReach: number
  totalImpressions: number
  profileVisits: number
  websiteClicks: number
  callClicks: number
  directionsClicks: number
  linkInBioClicks: number
  totalEngagement: number
  engagementRate: number // percentage e.g. 4.2
  totalStoryViews: number
  totalReelViews: number
}

export type StoryType = 'photo' | 'video' | 'poll' | 'sticker' | 'link'

export interface InstagramStory {
  id: string
  companyId: CompanyId
  title: string
  publishedAt: string // ISO string or human date
  thumbnailUrl: string
  storyType: StoryType
  views: number
  reach: number
  impressions: number
  likes: number
  replies: number
  shares: number
  forwardTaps: number
  backTaps: number
  exits: number
  linkClicks: number
  profileVisits: number
  followerConversion: number
  completionRate: number // percentage
  engagementRate: number // percentage
}

export interface InstagramReel {
  id: string
  companyId: CompanyId
  title: string
  publishedAt: string
  thumbnailUrl: string
  views: number
  reach: number
  likes: number
  comments: number
  shares: number
  saves: number
  watchTimeSeconds: number
  avgWatchTimeSeconds: number
  completionRate: number // percentage
  followersGained: number
  engagementRate: number // percentage
}

export type PostType = 'image' | 'carousel' | 'video'

export interface InstagramPost {
  id: string
  companyId: CompanyId
  title: string
  publishedAt: string
  thumbnailUrl: string
  postType: PostType
  reach: number
  impressions: number
  likes: number
  comments: number
  shares: number
  saves: number
  profileVisits: number
  followersGenerated: number
  engagementRate: number
}

export interface AudienceDemographics {
  ageDistribution: { range: string; percentage: number }[]
  genderDistribution: { gender: string; percentage: number }[]
  topCities: { city: string; percentage: number }[]
  topCountries: { country: string; percentage: number }[]
  activeDays: { day: string; activityScore: number }[] // 0-100
  activeHours: { hour: string; activityScore: number }[] // 0-100
}

export interface RevenueMixItem {
  label: string
  percentage: number
  amount: number
  color: MixColor
}

export interface CalculatedPeriodMetrics {
  totalRevenue: number
  prevPeriodRevenue: number
  revenueGrowthPct: number
  orders: number
  prevOrders: number
  ordersGrowthPct: number
  avgOrderValue: number
  prevAvgOrderValue: number
  aovGrowthPct: number
  
  todayRevenue: number
  yesterdayRevenue: number
  revenue7d: number
  revenue30d: number
  monthlyRevenue: number
  prevMonthRevenue: number

  currentFollowers: number
  followersGained: number
  followersLost: number
  netFollowers: number
  followerGrowthPct: number

  totalReach: number
  prevTotalReach: number
  reachGrowthPct: number
  followerReach: number
  nonFollowerReach: number
  organicReach: number

  totalImpressions: number
  prevTotalImpressions: number
  impressionsGrowthPct: number

  profileVisits: number
  websiteClicks: number
  callClicks: number
  directionsClicks: number
  bioClicks: number

  totalStoryViews: number
  prevStoryViews: number
  storyViewsGrowthPct: number
  avgStoryViews: number
  highestStoryViews: number
  lowestStoryViews: number
  storyCompletionRate: number
  storyEngagementRate: number
  storiesPosted: number

  totalReelViews: number
  prevReelViews: number
  reelViewsGrowthPct: number
  reelsPublished: number
  avgReelViews: number
  reelEngagementRate: number

  feedPostsPublished: number
  postReach: number
  avgPostReach: number

  overallEngagementRate: number
  linkClicksTotal: number
}

export interface DailyTrendPoint {
  date: string
  label: string
  revenue: number
  prevRevenue?: number
  orders: number
  reach: number
  storyViews: number
  reelViews: number
  followersGained: number
  engagementRate: number
}

export interface DataInsight {
  id: string
  type: 'positive' | 'warning' | 'neutral'
  title: string
  description: string
  metricImpact?: string
  suggestedAction?: string
}
