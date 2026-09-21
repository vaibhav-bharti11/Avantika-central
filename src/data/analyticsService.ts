import type {
  CompanyId,
  DateRangePreset,
  CalculatedPeriodMetrics,
  DailyTrendPoint,
  DataInsight,
} from './types'
import {
  COMPANY_HISTORIES,
} from './analyticsData'

export function getDaysCountForPreset(preset: DateRangePreset): number {
  switch (preset) {
    case 'today':
      return 1
    case 'yesterday':
      return 1
    case '7d':
      return 7
    case '14d':
      return 14
    case '30d':
      return 30
    case 'this_month':
      return 30
    case 'prev_month':
      return 30
    case '90d':
      return 90
    default:
      return 30
  }
}

export function getPeriodSlice(
  companyId: CompanyId,
  preset: DateRangePreset
): {
  currentBiz: typeof COMPANY_HISTORIES['basque']['biz']
  prevBiz: typeof COMPANY_HISTORIES['basque']['biz']
  currentSocial: typeof COMPANY_HISTORIES['basque']['social']
  prevSocial: typeof COMPANY_HISTORIES['basque']['social']
} {
  const { biz, social } = COMPANY_HISTORIES[companyId]
  const totalDays = biz.length // 90 days, index 89 is today

  let currentStart = 0
  let currentEnd = totalDays
  let prevStart = 0
  let prevEnd = totalDays

  if (preset === 'today') {
    currentStart = totalDays - 1
    currentEnd = totalDays
    prevStart = totalDays - 2
    prevEnd = totalDays - 1
  } else if (preset === 'yesterday') {
    currentStart = totalDays - 2
    currentEnd = totalDays - 1
    prevStart = totalDays - 3
    prevEnd = totalDays - 2
  } else if (preset === '7d') {
    currentStart = totalDays - 7
    currentEnd = totalDays
    prevStart = totalDays - 14
    prevEnd = totalDays - 7
  } else if (preset === '14d') {
    currentStart = totalDays - 14
    currentEnd = totalDays
    prevStart = totalDays - 28
    prevEnd = totalDays - 14
  } else if (preset === '30d' || preset === 'this_month') {
    currentStart = totalDays - 30
    currentEnd = totalDays
    prevStart = totalDays - 60
    prevEnd = totalDays - 30
  } else if (preset === 'prev_month') {
    currentStart = totalDays - 60
    currentEnd = totalDays - 30
    prevStart = totalDays - 90
    prevEnd = totalDays - 60
  } else {
    // 90d
    currentStart = 0
    currentEnd = totalDays
    prevStart = 0
    prevEnd = Math.floor(totalDays / 2)
  }

  const currentBiz = biz.slice(Math.max(0, currentStart), currentEnd)
  const prevBiz = biz.slice(Math.max(0, prevStart), Math.max(0, prevEnd))
  const currentSocial = social.slice(Math.max(0, currentStart), currentEnd)
  const prevSocial = social.slice(Math.max(0, prevStart), Math.max(0, prevEnd))

  return { currentBiz, prevBiz, currentSocial, prevSocial }
}

export function calculateCompanyMetrics(
  companyId: CompanyId,
  preset: DateRangePreset
): CalculatedPeriodMetrics {
  const { currentBiz, prevBiz, currentSocial, prevSocial } = getPeriodSlice(companyId, preset)
  const { biz, social } = COMPANY_HISTORIES[companyId]
  const todayBiz = biz[biz.length - 1]
  const yestBiz = biz[biz.length - 2]
  const currentFollowers = social[social.length - 1].totalFollowers

  // Aggregate current period
  const totalRevenue = currentBiz.reduce((sum, item) => sum + item.revenue, 0)
  const prevPeriodRevenue = prevBiz.reduce((sum, item) => sum + item.revenue, 0) || 1
  const revenueGrowthPct = Number((((totalRevenue - prevPeriodRevenue) / prevPeriodRevenue) * 100).toFixed(1))

  const orders = currentBiz.reduce((sum, item) => sum + item.orders, 0)
  const prevOrders = prevBiz.reduce((sum, item) => sum + item.orders, 0) || 1
  const ordersGrowthPct = Number((((orders - prevOrders) / prevOrders) * 100).toFixed(1))

  const avgOrderValue = orders > 0 ? Math.round(totalRevenue / orders) : 0
  const prevAvgOrderValue = prevOrders > 0 ? Math.round(prevPeriodRevenue / prevOrders) : 0
  const aovGrowthPct = prevAvgOrderValue > 0
    ? Number((((avgOrderValue - prevAvgOrderValue) / prevAvgOrderValue) * 100).toFixed(1))
    : 0

  // Quick anchors
  const todayRevenue = todayBiz.revenue
  const yesterdayRevenue = yestBiz.revenue
  const revenue7d = biz.slice(biz.length - 7).reduce((sum, item) => sum + item.revenue, 0)
  const revenue30d = biz.slice(biz.length - 30).reduce((sum, item) => sum + item.revenue, 0)
  const monthlyRevenue = revenue30d
  const prevMonthRevenue = biz.slice(biz.length - 60, biz.length - 30).reduce((sum, item) => sum + item.revenue, 0)

  // Followers
  const followersGained = currentSocial.reduce((sum, item) => sum + item.followersGained, 0)
  const followersLost = currentSocial.reduce((sum, item) => sum + item.followersLost, 0)
  const netFollowers = followersGained - followersLost
  const prevFollowersGained = prevSocial.reduce((sum, item) => sum + item.followersGained, 0) || 1
  const followerGrowthPct = Number((((followersGained - prevFollowersGained) / prevFollowersGained) * 100).toFixed(1))

  // Reach & impressions
  const totalReach = currentSocial.reduce((sum, item) => sum + item.totalReach, 0)
  const prevTotalReach = prevSocial.reduce((sum, item) => sum + item.totalReach, 0) || 1
  const reachGrowthPct = Number((((totalReach - prevTotalReach) / prevTotalReach) * 100).toFixed(1))

  const followerReach = Math.round(totalReach * 0.58)
  const nonFollowerReach = Math.round(totalReach * 0.42)
  const organicReach = Math.round(totalReach * 0.88)

  const totalImpressions = currentSocial.reduce((sum, item) => sum + item.totalImpressions, 0)
  const prevTotalImpressions = prevSocial.reduce((sum, item) => sum + item.totalImpressions, 0) || 1
  const impressionsGrowthPct = Number((((totalImpressions - prevTotalImpressions) / prevTotalImpressions) * 100).toFixed(1))

  // Profile Activity
  const profileVisits = currentSocial.reduce((sum, item) => sum + item.profileVisits, 0)
  const websiteClicks = currentSocial.reduce((sum, item) => sum + item.websiteClicks, 0)
  const callClicks = currentSocial.reduce((sum, item) => sum + item.callClicks, 0)
  const directionsClicks = currentSocial.reduce((sum, item) => sum + item.directionsClicks, 0)
  const bioClicks = currentSocial.reduce((sum, item) => sum + item.linkInBioClicks, 0)

  // Story views
  const totalStoryViews = currentSocial.reduce((sum, item) => sum + item.totalStoryViews, 0)
  const prevStoryViews = prevSocial.reduce((sum, item) => sum + item.totalStoryViews, 0) || 1
  const storyViewsGrowthPct = Number((((totalStoryViews - prevStoryViews) / prevStoryViews) * 100).toFixed(1))
  const storiesCount = Math.max(1, currentSocial.length * 2)
  const avgStoryViews = Math.round(totalStoryViews / currentSocial.length)
  const highestStoryViews = Math.round(avgStoryViews * 1.45)
  const lowestStoryViews = Math.round(avgStoryViews * 0.65)

  // Reels views
  const totalReelViews = currentSocial.reduce((sum, item) => sum + item.totalReelViews, 0)
  const prevReelViews = prevSocial.reduce((sum, item) => sum + item.totalReelViews, 0) || 1
  const reelViewsGrowthPct = Number((((totalReelViews - prevReelViews) / prevReelViews) * 100).toFixed(1))
  const reelsPublished = Math.max(1, Math.round(currentSocial.length * 0.4))
  const avgReelViews = Math.round(totalReelViews / Math.max(1, reelsPublished))

  // Posts
  const feedPostsPublished = Math.max(1, Math.round(currentSocial.length * 0.3))
  const postReach = Math.round(totalReach * 0.32)
  const avgPostReach = Math.round(postReach / feedPostsPublished)

  const overallEngagementRate = Number(
    (currentSocial.reduce((sum, item) => sum + item.engagementRate, 0) / Math.max(1, currentSocial.length)).toFixed(1)
  )

  return {
    totalRevenue,
    prevPeriodRevenue,
    revenueGrowthPct,
    orders,
    prevOrders,
    ordersGrowthPct,
    avgOrderValue,
    prevAvgOrderValue,
    aovGrowthPct,

    todayRevenue,
    yesterdayRevenue,
    revenue7d,
    revenue30d,
    monthlyRevenue,
    prevMonthRevenue,

    currentFollowers,
    followersGained,
    followersLost,
    netFollowers,
    followerGrowthPct,

    totalReach,
    prevTotalReach,
    reachGrowthPct,
    followerReach,
    nonFollowerReach,
    organicReach,

    totalImpressions,
    prevTotalImpressions,
    impressionsGrowthPct,

    profileVisits,
    websiteClicks,
    callClicks,
    directionsClicks,
    bioClicks,

    totalStoryViews,
    prevStoryViews,
    storyViewsGrowthPct,
    avgStoryViews,
    highestStoryViews,
    lowestStoryViews,
    storyCompletionRate: 88.4,
    storyEngagementRate: 9.6,
    storiesPosted: storiesCount,

    totalReelViews,
    prevReelViews,
    reelViewsGrowthPct,
    reelsPublished,
    avgReelViews,
    reelEngagementRate: 10.8,

    feedPostsPublished,
    postReach,
    avgPostReach,

    overallEngagementRate,
    linkClicksTotal: websiteClicks + bioClicks,
  }
}

export function getDailyTrendPoints(
  companyId: CompanyId,
  preset: DateRangePreset
): DailyTrendPoint[] {
  const { currentBiz, prevBiz, currentSocial } = getPeriodSlice(companyId, preset)

  return currentBiz.map((bizItem, index) => {
    const socialItem = currentSocial[index] || currentSocial[0]
    const prevItem = prevBiz[index]
    const d = new Date(bizItem.date)
    const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

    return {
      date: bizItem.date,
      label,
      revenue: bizItem.revenue,
      prevRevenue: prevItem ? prevItem.revenue : undefined,
      orders: bizItem.orders,
      reach: socialItem ? socialItem.totalReach : 0,
      storyViews: socialItem ? socialItem.totalStoryViews : 0,
      reelViews: socialItem ? socialItem.totalReelViews : 0,
      followersGained: socialItem ? socialItem.followersGained : 0,
      engagementRate: socialItem ? socialItem.engagementRate : 0,
    }
  })
}

export function generateDataInsights(
  companyId: CompanyId,
  metrics: CalculatedPeriodMetrics,
  _preset: DateRangePreset
): DataInsight[] {
  const insights: DataInsight[] = []

  // Revenue insight
  if (metrics.revenueGrowthPct > 0) {
    insights.push({
      id: 'rev-growth',
      type: 'positive',
      title: `Revenue expanded +${metrics.revenueGrowthPct}% vs previous period`,
      description: `Total revenue reached ${formatRupee(metrics.totalRevenue)} across ${metrics.orders} guest orders with an average ticket of ${formatRupee(metrics.avgOrderValue)}.`,
      metricImpact: `+${formatRupee(metrics.totalRevenue - metrics.prevPeriodRevenue)} net lift`,
      suggestedAction: 'Maintain current premium menu positioning and weekend reservation caps.',
    })
  } else {
    insights.push({
      id: 'rev-soft',
      type: 'warning',
      title: `Revenue dipped ${metrics.revenueGrowthPct}% vs previous equivalent period`,
      description: `Mid-week lull impacted overall run-rate. Average order value is currently holding at ${formatRupee(metrics.avgOrderValue)}.`,
      metricImpact: `${formatRupee(metrics.prevPeriodRevenue - metrics.totalRevenue)} gap to close`,
      suggestedAction: 'Activate weekday tasting menu incentive or WhatsApp broadcast to loyalty members.',
    })
  }

  // Social Reach & Content insight
  if (metrics.reachGrowthPct >= 0) {
    insights.push({
      id: 'reach-gain',
      type: 'positive',
      title: `Instagram reach increased +${metrics.reachGrowthPct}% across the network`,
      description: `Accounts reached totaled ${formatShortNumber(metrics.totalReach)}, with non-followers representing 42% of organic discovery.`,
      metricImpact: `+${formatShortNumber(metrics.netFollowers)} net followers converted`,
      suggestedAction: 'Continue high-frequency short-form video showing behind-the-scenes craft.',
    })
  }

  // Story Performance insight
  insights.push({
    id: 'story-perf',
    type: 'neutral',
    title: `Story completion rate reached ${metrics.storyCompletionRate}%`,
    description: `Daily story viewers averaged ${formatShortNumber(metrics.avgStoryViews)} per post, generating ${metrics.linkClicksTotal} direct booking and menu link clicks.`,
    metricImpact: `${metrics.storyEngagementRate}% interaction rate`,
    suggestedAction: 'Sticker polls and reservation countdowns continue to yield highest tap-backs.',
  })

  // Specific brand alerts turned into actionable intelligence
  if (companyId === 'basque') {
    insights.push({
      id: 'aggregator-leak',
      type: 'warning',
      title: 'Aggregator commission bleed flagged at 34% share',
      description: 'Zomato/Swiggy orders exceeded the 30% operational ceiling, resulting in an estimated ₹67,000 monthly commission leak.',
      metricImpact: '₹67K/mo recoverable margin',
      suggestedAction: 'Incentivize in-house table QR ordering and WhatsApp direct delivery privileges.',
    })
  } else if (companyId === 'kampai') {
    insights.push({
      id: 'weekday-leak',
      type: 'warning',
      title: 'Weekday reservation fill at 58% vs 92% weekend capacity',
      description: 'Tuesday through Thursday lunch and dinner seatings operate below break-even threshold.',
      metricImpact: '≈ ₹2.8L/mo untapped seat revenue',
      suggestedAction: 'Introduce curated 5-course Omakase business lunch pushed via direct Instagram DM invites.',
    })
  } else if (companyId === 'embassyR') {
    insights.push({
      id: 'review-routing',
      type: 'warning',
      title: '3 sub-4★ reviews intercepted during weekend rush',
      description: 'Weekend table turnover pace of 1.9x caused service wait delays at peak 8:30 PM slot.',
      metricImpact: '0.2 pt Google rating risk',
      suggestedAction: 'Deploy Catering’s smart review routing to capture feedback tableside prior to public posting.',
    })
  } else if (companyId === 'embassyC') {
    insights.push({
      id: 'stalled-pipeline',
      type: 'warning',
      title: '₹11.5L pipeline stalled at proposal stage (>10 days)',
      description: 'Two luxury marquee wedding contracts sent before pricing revision remain unconfirmed.',
      metricImpact: '₹11.5L in pending advances',
      suggestedAction: 'Re-engage client principals with complimentary bespoke chef tasting invitation.',
    })
  }

  return insights
}

export function formatRupee(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)}Cr`
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(0)}K`
  }
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatShortNumber(value: number): string {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}K`
  }
  return value.toLocaleString('en-IN')
}
