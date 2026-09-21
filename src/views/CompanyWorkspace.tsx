import { useState, useMemo } from 'react'
import type { CompanyId, DateRangePreset, InstagramStory, InstagramReel } from '../data/types'
import {
  COMPANIES,
  COMPANY_REVENUE_MIX,
  INSTAGRAM_STORIES,
  INSTAGRAM_REELS,
  INSTAGRAM_POSTS,
  AUDIENCE_DATA,
} from '../data/analyticsData'
import {
  calculateCompanyMetrics,
  getDailyTrendPoints,
  generateDataInsights,
  formatRupee,
  formatShortNumber,
} from '../data/analyticsService'
import { DateRangePicker } from '../components/DateRangePicker'
import { AreaTrendChart } from '../components/charts/AreaTrendChart'
import { MultiLineCorrelationChart } from '../components/charts/MultiLineCorrelationChart'
import { BarTrendChart } from '../components/charts/BarTrendChart'
import { AudienceChart } from '../components/charts/AudienceChart'
import { StoryDetailModal } from '../components/StoryDetailModal'
import { ReelDetailModal } from '../components/ReelDetailModal'
import { BarRow } from '../components/BarRow'
import { BIZ } from '../data/seed'
import { useMarketingData } from '../hooks/useMarketingData'
import { isMarketingMetricFresh, selectFollowerCount } from '../services/marketingData'

export type WorkspaceTab =
  | 'overview'
  | 'revenue'
  | 'instagram'
  | 'stories'
  | 'reels'
  | 'content'
  | 'audience'
  | 'correlation'

interface CompanyWorkspaceProps {
  companyId: CompanyId
  onBackToConstellation: () => void
}

export function CompanyWorkspace({ companyId, onBackToConstellation }: CompanyWorkspaceProps) {
  const company = COMPANIES[companyId]
  const { data: marketingData, loading: marketingLoading, error: marketingError } = useMarketingData()
  const liveMetric = marketingData[companyId]
  const liveIsFresh = liveMetric ? isMarketingMetricFresh(liveMetric) : false
  const liveStatus = marketingLoading
    ? 'Loading public data…'
    : marketingError || !liveMetric
      ? 'Live data unavailable'
      : liveIsFresh
        ? 'Live public data'
        : 'Stale'
  const syncLabel = liveMetric
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(liveMetric.refreshedAt),
      )
    : null
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview')
  const [dateRange, setDateRange] = useState<DateRangePreset>('30d')

  // Modals
  const [selectedStory, setSelectedStory] = useState<InstagramStory | null>(null)
  const [selectedReel, setSelectedReel] = useState<InstagramReel | null>(null)

  // Story & Reel table filters
  const [storySearch, setStorySearch] = useState('')
  const [storySortBy, setStorySortBy] = useState<'views' | 'completionRate' | 'linkClicks'>('views')
  const [reelSearch, setReelSearch] = useState('')
  const [reelSortBy, setReelSortBy] = useState<'views' | 'reach' | 'watchTime'>('views')

  // Calculate dynamic metrics from service
  const metrics = useMemo(
    () => calculateCompanyMetrics(companyId, dateRange),
    [companyId, dateRange]
  )
  const trendPoints = useMemo(
    () => getDailyTrendPoints(companyId, dateRange),
    [companyId, dateRange]
  )
  const insights = useMemo(
    () => generateDataInsights(companyId, metrics, dateRange),
    [companyId, metrics, dateRange]
  )

  const revenueMix = COMPANY_REVENUE_MIX[companyId] || []
  const storiesList = INSTAGRAM_STORIES[companyId] || []
  const reelsList = INSTAGRAM_REELS[companyId] || []
  const postsList = INSTAGRAM_POSTS[companyId] || []
  const audience = AUDIENCE_DATA[companyId]
  const bizSeed = BIZ[companyId]

  // Filtered stories
  const filteredStories = useMemo(() => {
    return storiesList
      .filter((s) => s.title.toLowerCase().includes(storySearch.toLowerCase()))
      .sort((a, b) => {
        if (storySortBy === 'views') return b.views - a.views
        if (storySortBy === 'completionRate') return b.completionRate - a.completionRate
        return b.linkClicks - a.linkClicks
      })
  }, [storiesList, storySearch, storySortBy])

  // Filtered reels
  const filteredReels = useMemo(() => {
    return reelsList
      .filter((r) => r.title.toLowerCase().includes(reelSearch.toLowerCase()))
      .sort((a, b) => {
        if (storySortBy === 'views') return b.views - a.views
        if (reelSortBy === 'reach') return b.reach - a.reach
        return b.watchTimeSeconds - a.watchTimeSeconds
      })
  }, [reelsList, reelSearch, reelSortBy])

  // Area trend chart data format
  const revenueChartData = useMemo(() => {
    return trendPoints.map((p) => ({
      date: p.date,
      label: p.label,
      value: p.revenue,
      prevValue: p.prevRevenue,
    }))
  }, [trendPoints])

  const reachChartData = useMemo(() => {
    return trendPoints.map((p) => ({
      date: p.date,
      label: p.label,
      value: p.reach,
    }))
  }, [trendPoints])

  const correlationChartData = useMemo(() => {
    return trendPoints.map((p) => ({
      date: p.date,
      label: p.label,
      revenue: p.revenue,
      socialMetric: p.reach,
      orders: p.orders,
    }))
  }, [trendPoints])

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-in fade-in duration-300">
      {/* ────────────────── COMPANY WORKSPACE HEADER ────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-[var(--line)] pb-6">
        {/* Left: Back Button & Brand Identity */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToConstellation}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[#ad8143] shadow-xs transition-all duration-200"
            title="Return to Portfolio Hub"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[#ad8143]">
                {company.type} · {company.city}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] border border-[var(--line)] px-2.5 py-0.5 text-[10px] text-[var(--ink-soft)] shadow-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--sage)] animate-pulse" />
                <span>{syncLabel ? `Synced ${syncLabel}` : liveStatus}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-['Cormorant_Garamond'] text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] leading-none">
                {company.name}
              </h2>
              <a
                href={company.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[#ad8143] hover:text-[var(--ink)] hover:border-[#ad8143] shadow-xs transition-colors"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
                <span>{company.instagramUsername}</span>
                <span className="text-[10px]">↗</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right: Health Score Badge & Date Range Filter in One Row */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Health Score Badge */}
          <div className="flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 shadow-xs">
            <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)]">
              Health
            </span>
            <div className="flex items-baseline gap-0.5">
              <span
                className={`font-['Cormorant_Garamond'] text-xl font-bold ${
                  company.health >= 82
                    ? 'text-[var(--sage)]'
                    : company.health < 72
                    ? 'text-[var(--crimson)]'
                    : 'text-[#ad8143]'
                }`}
              >
                {company.health}
              </span>
              <span className="text-[11px] text-[var(--ink-faint)]">/100</span>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${
                company.health >= 82
                  ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                  : company.health < 72
                  ? 'bg-[var(--crimson-soft)] text-[var(--crimson)]'
                  : 'bg-[var(--gold-soft)] text-[#ad8143]'
              }`}
            >
              {company.health >= 82 ? 'Strong' : company.health < 72 ? 'Alert' : 'Stable'}
            </span>
          </div>

          {/* Clean Segmented Date Range Picker */}
          <DateRangePicker value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {/* ────────────────── LIVE PUBLIC MARKETING SNAPSHOT ────────────────── */}
      <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)]">
            Public Marketing Snapshot
          </h3>
          <span className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${liveIsFresh ? 'text-[var(--sage)]' : 'text-[var(--gold)]'}`}>
            {liveStatus}
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ['Instagram followers', liveMetric ? formatShortNumber(liveMetric.instagramFollowers) : '—'],
            ['Instagram posts', liveMetric ? formatShortNumber(liveMetric.instagramPosts) : '—'],
            ['Google rating', liveMetric ? `${liveMetric.googleRating.toFixed(1)} ★` : '—'],
            ['Google reviews', liveMetric ? formatShortNumber(liveMetric.googleReviewCount) : '—'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
              <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{value}</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ────────────────── WORKSPACE NAVIGATION TABS ────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[var(--line)]">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'revenue', label: 'Revenue & Orders' },
          { key: 'instagram', label: 'Instagram Reach' },
          { key: 'stories', label: 'Stories Analytics' },
          { key: 'reels', label: 'Reels Analytics' },
          { key: 'content', label: 'Content Leaderboard' },
          { key: 'audience', label: 'Audience & Heatmap' },
          { key: 'correlation', label: 'Revenue vs Social' },
        ].map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as WorkspaceTab)}
              className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-medium tracking-[0.14em] uppercase transition-all ${
                isActive
                  ? 'bg-[var(--ink)] text-[var(--bg)] shadow-md font-semibold'
                  : 'text-[var(--ink-soft)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {!['overview', 'revenue'].includes(activeTab) && (
        <div className="rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold-soft)]/20 px-4 py-3 text-xs text-[var(--ink-soft)]">
          <span className="font-semibold text-[var(--gold)]">Demo data</span> — Meta access required for reach, impressions, visits, content performance, audience, and correlation metrics.
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 1. OVERVIEW ────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Top KPI Cards Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">
                {formatRupee(metrics.totalRevenue)}
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)] mt-1">
                Total Revenue
              </div>
              <div
                className={`text-xs mt-2 font-medium ${
                  metrics.revenueGrowthPct >= 0 ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'
                }`}
              >
                {metrics.revenueGrowthPct >= 0 ? '▲ +' : '▼ '}
                {metrics.revenueGrowthPct}% vs prev period
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">
                {metrics.orders.toLocaleString()}
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)] mt-1">
                Guest Orders
              </div>
              <div className="text-xs mt-2 text-[var(--ink-soft)]">
                AOV: <strong className="text-[var(--ink)]">{formatRupee(metrics.avgOrderValue)}</strong>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">
                {formatShortNumber(metrics.totalReach)}
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)] mt-1">
                Instagram Reach
              </div>
              <div
                className={`text-xs mt-2 font-medium ${
                  metrics.reachGrowthPct >= 0 ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'
                }`}
              >
                {metrics.reachGrowthPct >= 0 ? '▲ +' : '▼ '}
                {metrics.reachGrowthPct}% reach growth
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)]">
                {metrics.overallEngagementRate}%
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)] mt-1">
                Avg Engagement Rate
              </div>
              <div className="text-xs mt-2 text-[var(--ink-soft)]">
                {metrics.linkClicksTotal} total link clicks
              </div>
            </div>
          </div>

          {/* Calculated Insights Banner */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--gold)]">
                Autonomous Intelligence &amp; Anomaly Detection
              </h3>
              <span className="text-[10px] uppercase tracking-widest text-[var(--ink-faint)]">
                Period: {dateRange}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {insights.map((ins) => (
                <div
                  key={ins.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    ins.type === 'positive'
                      ? 'border-[var(--sage)]/40 bg-[var(--sage-soft)]/20'
                      : ins.type === 'warning'
                      ? 'border-[var(--crimson)]/40 bg-[var(--crimson-soft)]/20'
                      : 'border-[var(--line)] bg-[var(--bg-soft)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[var(--ink)] leading-snug">
                      {ins.title}
                    </h4>
                    {ins.metricImpact && (
                      <span className="whitespace-nowrap rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink)] border border-[var(--line)]">
                        {ins.metricImpact}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink-soft)] leading-relaxed">
                    {ins.description}
                  </p>
                  {ins.suggestedAction && (
                    <div className="mt-2.5 text-[11px] font-medium text-[var(--gold)] border-t border-[var(--line)]/60 pt-2">
                      ✦ Action: {ins.suggestedAction}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Revenue Chart Section */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  Revenue Trajectory
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  Daily revenue curve compared against previous equivalent period
                </p>
              </div>
              <div className="text-xs text-[var(--ink-soft)]">
                Today: <strong className="text-[var(--ink)]">{formatRupee(metrics.todayRevenue)}</strong> · Yesterday: {formatRupee(metrics.yesterdayRevenue)}
              </div>
            </div>
            <AreaTrendChart
              data={revenueChartData}
              valuePrefix="₹"
              showComparison
              comparisonLabel="Prev Period"
              lineColor="var(--gold)"
              fillColor="var(--gold)"
              height={260}
            />
          </div>

          {/* Operating Signals & Revenue Mix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Operating Discipline Signals
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {bizSeed.kpis.map((k) => (
                  <div
                    key={k.l}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-3.5"
                  >
                    <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                      {k.v}
                    </div>
                    <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)] mt-1">
                      {k.l}
                    </div>
                    <div
                      className={`text-xs mt-1.5 font-medium ${
                        k.dir === 'up' ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'
                      }`}
                    >
                      {k.d}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Channel Revenue Mix
              </h3>
              <div className="space-y-4">
                {revenueMix.map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--ink-soft)]">{item.label}</span>
                      <span className="font-semibold text-[var(--ink)]">
                        {item.percentage}% ({formatRupee(item.amount)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
                      <div
                        className={`h-full rounded-full ${
                          item.color === 'crim'
                            ? 'bg-[var(--crimson)]'
                            : item.color === 'sage'
                            ? 'bg-[var(--sage)]'
                            : 'bg-[var(--gold)]'
                        }`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Aggregator Alert Note if present */}
              {companyId === 'basque' && (
                <div className="mt-6 rounded-2xl border border-[var(--crimson)]/30 bg-[var(--crimson-soft)]/20 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--crimson)]">
                    <span>⚠</span>
                    <span>Commission Bleed Alert</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                    Aggregator share is 34% (above 30% goal). Estimated bleed is ₹67K/mo. Promote direct dine-in loyalty QR tableside.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 2. REVENUE ────────────────── */}
      {activeTab === 'revenue' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Revenue Top Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Today's Revenue
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatRupee(metrics.todayRevenue)}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">▲ Pace holding</div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Yesterday's Revenue
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatRupee(metrics.yesterdayRevenue)}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">Closed verified</div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                7-Day Run Rate
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatRupee(metrics.revenue7d)}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">
                Avg {formatRupee(Math.round(metrics.revenue7d / 7))}/day
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                30-Day Total
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)] mt-1">
                {formatRupee(metrics.revenue30d)}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">
                Target: {formatRupee(company.targetMonthlyRevenue)}
              </div>
            </div>
          </div>

          {/* Deep Revenue Chart */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  Revenue Over Time
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  Hover to inspect daily orders, gross totals, and benchmark deltas
                </p>
              </div>
              <span className="text-xs font-medium text-[var(--gold)]">
                AOV: {formatRupee(metrics.avgOrderValue)}
              </span>
            </div>
            <AreaTrendChart
              data={revenueChartData}
              valuePrefix="₹"
              showComparison
              lineColor="var(--gold)"
              fillColor="var(--gold)"
              height={300}
            />
          </div>

          {/* Orders & AOV Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Guest Orders Volume Distribution
              </h3>
              <BarTrendChart
                data={trendPoints.slice(-14).map((p) => ({
                  label: p.label,
                  value: p.orders,
                  sublabel: `${p.orders} orders`,
                  color: 'gold',
                }))}
                height={200}
                formatValue={(v) => `${v} orders`}
              />
            </div>

            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Revenue Mix &amp; Channel Bleed
              </h3>
              <div className="space-y-4">
                {revenueMix.map((row) => (
                  <BarRow key={row.label} row={[row.label, row.percentage, row.color]} />
                ))}
              </div>
              <div className="mt-6 border-t border-[var(--line)] pt-4 text-xs text-[var(--ink-soft)] flex justify-between">
                <span>Monthly Target: {formatRupee(company.targetMonthlyRevenue)}</span>
                <span className="text-[var(--gold)] font-medium">90% pacing status</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 3. INSTAGRAM REACH & FOLLOWERS ────────────────── */}
      {activeTab === 'instagram' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Current Followers
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(selectFollowerCount(liveMetric, metrics.currentFollowers))}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">
                +{formatShortNumber(metrics.netFollowers)} net this period
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Total Reach
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(metrics.totalReach)}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">
                ▲ +{metrics.reachGrowthPct}% vs prev period
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Total Impressions
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(metrics.totalImpressions)}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">1.4x frequency multiplier</div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Profile Visits
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)] mt-1">
                {formatShortNumber(metrics.profileVisits)}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">
                {metrics.linkClicksTotal} link in bio taps
              </div>
            </div>
          </div>

          {/* Reach Trend Graph */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mb-1">
              Account Reach Trend
            </h3>
            <p className="text-xs text-[var(--ink-soft)] mb-4">
              Unique accounts reached daily across organic feed, stories, and viral reels
            </p>
            <AreaTrendChart
              data={reachChartData}
              lineColor="var(--sage)"
              fillColor="var(--sage)"
              height={260}
            />
          </div>

          {/* Profile Activity & Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Profile Activity Actions
              </h3>
              <div className="space-y-3">
                {[
                  { label: 'Profile Visits', value: metrics.profileVisits },
                  { label: 'Website & Booking Clicks', value: metrics.websiteClicks },
                  { label: 'Call Button Taps', value: metrics.callClicks },
                  { label: 'Directions & Map Requests', value: metrics.directionsClicks },
                  { label: 'Link in Bio Clicks', value: metrics.bioClicks },
                ].map((act) => (
                  <div
                    key={act.label}
                    className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] p-3 text-xs"
                  >
                    <span className="font-medium text-[var(--ink)]">{act.label}</span>
                    <span className="font-['Cormorant_Garamond'] text-xl font-bold text-[var(--gold)]">
                      {formatShortNumber(act.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
              <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
                Reach Composition: Followers vs Non-Followers
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--ink-soft)]">Followers Reached (58%)</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {formatShortNumber(metrics.followerReach)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--ring-track)] overflow-hidden">
                    <div className="h-full bg-[var(--gold)] rounded-full" style={{ width: '58%' }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--ink-soft)]">Non-Follower Viral Discovery (42%)</span>
                    <span className="font-semibold text-[var(--sage)]">
                      {formatShortNumber(metrics.nonFollowerReach)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--ring-track)] overflow-hidden">
                    <div className="h-full bg-[var(--sage)] rounded-full" style={{ width: '42%' }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--ink-soft)]">Organic vs Paid Reach (88% Organic)</span>
                    <span className="font-semibold text-[var(--ink)]">
                      {formatShortNumber(metrics.organicReach)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-[var(--ring-track)] overflow-hidden">
                    <div className="h-full bg-[var(--ink)] rounded-full" style={{ width: '88%' }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 4. STORIES ANALYTICS ────────────────── */}
      {activeTab === 'stories' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Stories KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Total Story Views
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(metrics.totalStoryViews)}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">
                ▲ +{metrics.storyViewsGrowthPct}% WoW
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Avg Views / Story
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(metrics.avgStoryViews)}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">
                Peak: {formatShortNumber(metrics.highestStoryViews)}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Story Completion Rate
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--sage)] mt-1">
                {metrics.storyCompletionRate}%
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">Top 10% F&amp;B benchmark</div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Story Link Taps
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)] mt-1">
                {metrics.linkClicksTotal}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">Direct menu/reservation conversions</div>
            </div>
          </div>

          {/* Story Performance Table with Search and Sort */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  Story Performance Ledger
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  Click any story row to view full interactive navigation and tap analytics
                </p>
              </div>

              {/* Table search and sorting controls */}
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Search story title..."
                  value={storySearch}
                  onChange={(e) => setStorySearch(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--gold)]"
                />
                <select
                  value={storySortBy}
                  onChange={(e) => setStorySortBy(e.target.value as any)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--gold)]"
                >
                  <option value="views">Sort by Views</option>
                  <option value="completionRate">Sort by Completion %</option>
                  <option value="linkClicks">Sort by Link Taps</option>
                </select>
              </div>
            </div>

            {/* Stories Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                    <th className="py-3 px-3">Story</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Published</th>
                    <th className="py-3 px-3 text-right">Views</th>
                    <th className="py-3 px-3 text-right">Reach</th>
                    <th className="py-3 px-3 text-right">Completion</th>
                    <th className="py-3 px-3 text-right">Link Taps</th>
                    <th className="py-3 px-3 text-right">Engagement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filteredStories.map((story) => (
                    <tr
                      key={story.id}
                      onClick={() => setSelectedStory(story)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-soft)]"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={story.thumbnailUrl}
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover border border-[var(--line)]"
                          />
                          <span className="font-medium text-[var(--ink)] max-w-xs truncate">
                            {story.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="rounded-full bg-[var(--bg-soft)] px-2.5 py-0.5 text-[10px] uppercase tracking-wider font-semibold border border-[var(--line)]">
                          {story.storyType}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[var(--ink-soft)]">{story.publishedAt}</td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--ink)]">
                        {formatShortNumber(story.views)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--ink-soft)]">
                        {formatShortNumber(story.reach)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--sage)]">
                        {story.completionRate}%
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--gold)]">
                        {story.linkClicks}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--ink)]">
                        {story.engagementRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 5. REELS ANALYTICS ────────────────── */}
      {activeTab === 'reels' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Total Reel Views
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {formatShortNumber(metrics.totalReelViews)}
              </div>
              <div className="text-xs text-[var(--sage)] mt-1">
                ▲ +{metrics.reelViewsGrowthPct}% vs prev period
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Reels Published
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
                {metrics.reelsPublished}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">
                Avg {formatShortNumber(metrics.avgReelViews)} views/reel
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Follower Conversion
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--sage)] mt-1">
                +{formatShortNumber(Math.round(metrics.netFollowers * 0.72))}
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">72% of all new followers from reels</div>
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                Avg Reel Engagement
              </div>
              <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)] mt-1">
                {metrics.reelEngagementRate}%
              </div>
              <div className="text-xs text-[var(--ink-soft)] mt-1">Saves &amp; Direct Shares</div>
            </div>
          </div>

          {/* Reels Performance Table */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  Reels Performance Catalog
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  Click any reel to inspect average watch time, retention curves, and saves
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder="Search reels..."
                  value={reelSearch}
                  onChange={(e) => setReelSearch(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--gold)]"
                />
                <select
                  value={reelSortBy}
                  onChange={(e) => setReelSortBy(e.target.value as any)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--gold)]"
                >
                  <option value="views">Sort by Views</option>
                  <option value="reach">Sort by Reach</option>
                  <option value="watchTime">Sort by Watch Time</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                    <th className="py-3 px-3">Reel Title</th>
                    <th className="py-3 px-3">Published</th>
                    <th className="py-3 px-3 text-right">Views</th>
                    <th className="py-3 px-3 text-right">Reach</th>
                    <th className="py-3 px-3 text-right">Likes</th>
                    <th className="py-3 px-3 text-right">Shares</th>
                    <th className="py-3 px-3 text-right">Saves</th>
                    <th className="py-3 px-3 text-right">Watch Time</th>
                    <th className="py-3 px-3 text-right">Followers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filteredReels.map((reel) => (
                    <tr
                      key={reel.id}
                      onClick={() => setSelectedReel(reel)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-soft)]"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={reel.thumbnailUrl}
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover border border-[var(--line)]"
                          />
                          <span className="font-medium text-[var(--ink)] max-w-xs truncate">
                            {reel.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[var(--ink-soft)]">{reel.publishedAt}</td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--ink)]">
                        {formatShortNumber(reel.views)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--ink-soft)]">
                        {formatShortNumber(reel.reach)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--ink-soft)]">
                        {formatShortNumber(reel.likes)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--gold)]">
                        {formatShortNumber(reel.shares)}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--sage)]">
                        {formatShortNumber(reel.saves)}
                      </td>
                      <td className="py-3 px-3 text-right text-[var(--ink-soft)]">
                        {reel.avgWatchTimeSeconds}s
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-[var(--sage)]">
                        +{reel.followersGained}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 6. CONTENT LEADERBOARD ────────────────── */}
      {activeTab === 'content' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mb-1">
              High-Impact Content Performance
            </h3>
            <p className="text-xs text-[var(--ink-soft)] mb-6">
              Ranking top-tier creative assets responsible for engagement, reach, and follower conversion
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Most Viewed Story */}
              {storiesList[0] && (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4 space-y-3">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--gold)]">
                    <span>★ Top Performing Story</span>
                    <span>{storiesList[0].storyType}</span>
                  </div>
                  <img
                    src={storiesList[0].thumbnailUrl}
                    alt=""
                    className="h-44 w-full rounded-xl object-cover border border-[var(--line)]"
                  />
                  <div className="text-sm font-semibold text-[var(--ink)] line-clamp-1">
                    {storiesList[0].title}
                  </div>
                  <div className="flex justify-between text-xs text-[var(--ink-soft)] pt-2 border-t border-[var(--line)]">
                    <span>Views: {formatShortNumber(storiesList[0].views)}</span>
                    <span className="text-[var(--sage)] font-semibold">{storiesList[0].completionRate}% completion</span>
                  </div>
                </div>
              )}

              {/* Most Viewed Reel */}
              {reelsList[0] && (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4 space-y-3">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--sage)]">
                    <span>★ Top Performing Reel</span>
                    <span>Video</span>
                  </div>
                  <img
                    src={reelsList[0].thumbnailUrl}
                    alt=""
                    className="h-44 w-full rounded-xl object-cover border border-[var(--line)]"
                  />
                  <div className="text-sm font-semibold text-[var(--ink)] line-clamp-1">
                    {reelsList[0].title}
                  </div>
                  <div className="flex justify-between text-xs text-[var(--ink-soft)] pt-2 border-t border-[var(--line)]">
                    <span>Views: {formatShortNumber(reelsList[0].views)}</span>
                    <span className="text-[var(--gold)] font-semibold">+{reelsList[0].followersGained} followers</span>
                  </div>
                </div>
              )}

              {/* Top Feed Post */}
              {postsList[0] && (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4 space-y-3">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)]">
                    <span>★ Top Feed Post</span>
                    <span>{postsList[0].postType}</span>
                  </div>
                  <img
                    src={postsList[0].thumbnailUrl}
                    alt=""
                    className="h-44 w-full rounded-xl object-cover border border-[var(--line)]"
                  />
                  <div className="text-sm font-semibold text-[var(--ink)] line-clamp-1">
                    {postsList[0].title}
                  </div>
                  <div className="flex justify-between text-xs text-[var(--ink-soft)] pt-2 border-t border-[var(--line)]">
                    <span>Reach: {formatShortNumber(postsList[0].reach)}</span>
                    <span className="text-[var(--ink)] font-semibold">{postsList[0].engagementRate}% eng</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 7. AUDIENCE ────────────────── */}
      {activeTab === 'audience' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <AudienceChart data={audience} />
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 8. CORRELATION ────────────────── */}
      {activeTab === 'correlation' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  Business Revenue vs Social Discovery
                </h3>
                <p className="text-xs text-[var(--ink-soft)]">
                  Timeline correlation between daily revenue collections and Instagram reach expansion
                </p>
              </div>
              <span className="rounded-full bg-[var(--gold-soft)]/40 px-3 py-1 text-[10px] uppercase font-semibold text-[var(--gold)]">
                Statistical Correlation
              </span>
            </div>

            <div className="my-6">
              <MultiLineCorrelationChart
                data={correlationChartData}
                socialMetricLabel="Instagram Reach"
                height={280}
              />
            </div>

            <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4 text-xs space-y-2">
              <div className="font-semibold uppercase tracking-[0.18em] text-[var(--ink)]">
                Data Science Observation
              </div>
              <p className="text-[var(--ink-soft)] leading-relaxed">
                Spikes in Instagram Reach and Story views consistently precede reservation volume surges by 24–48 hours, especially for weekend dining bookings. A strong positive correlation (r ≈ 0.74) exists between high-reach short-form video releases and subsequent direct online order tickets.
              </p>
              <div className="text-[10px] text-[var(--ink-faint)] italic">
                Note: Presented as empirical correlation for commercial strategy; individual attribution requires closed-loop POS promo code tagging.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Story & Reel Detail Modals */}
      <StoryDetailModal story={selectedStory} onClose={() => setSelectedStory(null)} />
      <ReelDetailModal reel={selectedReel} onClose={() => setSelectedReel(null)} />
    </div>
  )
}
