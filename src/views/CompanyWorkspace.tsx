import { useState } from 'react'
import { BRAND_LINKS, systemsFor } from '../data/links'
import type { CompanyId, DateRangePreset } from '../data/types'
import { COMPANIES } from '../data/brands'
import { formatShortNumber } from '../data/format'
import { DateRangePicker } from '../components/DateRangePicker'
import { useSheet } from '../context/SheetContext'
import { isMarketingFresh } from '../data/sheet'
import { FinancePanel } from '../components/FinancePanel'
import { RecentPosts, RevenueVsSocial } from '../components/SocialPanels'
import { SystemsPanel } from '../components/SystemsPanel'
import { FounderPanel } from '../components/FounderPanel'

export type WorkspaceTab =
  | 'overview'
  | 'revenue'
  | 'instagram'
  | 'stories'
  | 'reels'
  | 'content'
  | 'audience'
  | 'correlation'
  | 'founder'
  | 'systems'

interface CompanyWorkspaceProps {
  companyId: CompanyId
  onBackToConstellation: () => void
}

export function CompanyWorkspace({ companyId, onBackToConstellation }: CompanyWorkspaceProps) {
  const company = COMPANIES[companyId]
  const { marketingData, marketingLoading, marketingError } = useSheet()
  const liveMetric = marketingData[companyId]
  const liveIsFresh = liveMetric ? isMarketingFresh(liveMetric) : false
  const liveStatus = marketingLoading
    ? 'Loading public data…'
    : marketingError
      ? liveMetric
        ? 'Last successful sheet snapshot'
        : 'Sheet data unavailable'
      : liveMetric
        ? liveIsFresh
          ? 'Google Sheets snapshot'
          : 'Stale'
        : 'No marketing row in sheet'
  const syncLabel = liveMetric
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(liveMetric.refreshedAt),
      )
    : null
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview')
  const [dateRange, setDateRange] = useState<DateRangePreset>('this_month')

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
              {[...(BRAND_LINKS[company.id] ?? []).filter((l) => l.label !== 'Instagram'), ...systemsFor(company.id)].map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={l.note}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[#ad8143] shadow-xs transition-colors"
                >
                  <span>{l.label}</span>
                  <span className="text-[10px]">↗</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Health Score Badge & Date Range Filter in One Row */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Health Score Badge: no health source in the sheet */}
          <div className="flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 shadow-xs">
            <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)]">Health</span>
            <span className="font-['Cormorant_Garamond'] text-xl font-bold text-[var(--ink-faint)]">—</span>
            <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#ad8143]">Unavailable</span>
          </div>

          {/* Clean Segmented Date Range Picker */}
          <DateRangePicker value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {/* ────────────────── LIVE PUBLIC MARKETING SNAPSHOT ────────────────── */}
      <section className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)]">
            Instagram &amp; Google · Sheet Snapshot
          </h3>
          <span className={`text-[10px] font-semibold uppercase tracking-[0.16em] ${liveIsFresh ? 'text-[var(--sage)]' : 'text-[var(--gold)]'}`}>
            {liveStatus}
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            ['Instagram followers', liveMetric ? formatShortNumber(liveMetric.instagramFollowers) : '—'],
            ['Instagram posts', liveMetric ? formatShortNumber(liveMetric.instagramPosts) : '—'],
            ['Google rating', liveMetric && liveMetric.googleRating !== undefined ? `${liveMetric.googleRating.toFixed(1)} ★` : '—'],
            ['Google reviews', liveMetric?.googleReviewCount !== undefined ? formatShortNumber(liveMetric.googleReviewCount) : '—'],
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
          { key: 'founder', label: 'Founder Desk' },
          { key: 'systems', label: 'Systems' },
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

      {(activeTab === 'overview' || activeTab === 'revenue') && (
        <div className="animate-in fade-in duration-200">
          <FinancePanel companyId={companyId} preset={dateRange} />
        </div>
      )}

      {['instagram', 'stories', 'reels', 'audience'].includes(activeTab) && (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-soft)]">
          <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">No data source yet</div>
          <p className="mt-2">
            Reach, impressions, stories, reels and audience figures need Instagram Insights, which is not connected to the sheet. Nothing is shown here until it is. Follower and post counts above, the Content Leaderboard and Revenue vs Social use real data.
          </p>
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 6. CONTENT LEADERBOARD ────────────────── */}
      {activeTab === 'content' && (
        <div className="animate-in fade-in duration-200">
          <RecentPosts companyId={companyId} />
        </div>
      )}

      {activeTab === 'founder' && (
        <div className="animate-in fade-in duration-200">
          <FounderPanel companyId={companyId} />
        </div>
      )}

      {activeTab === 'systems' && (
        <div className="animate-in fade-in duration-200">
          <SystemsPanel companyId={companyId} />
        </div>
      )}

      {/* ────────────────── TAB CONTENT: 8. CORRELATION ────────────────── */}
      {activeTab === 'correlation' && (
        <div className="animate-in fade-in duration-200">
          <RevenueVsSocial companyId={companyId} />
        </div>
      )}

    </div>
  )
}
