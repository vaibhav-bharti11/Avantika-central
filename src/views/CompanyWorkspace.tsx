import { Phase2Lock } from '../components/ui'
import { useEffect, useState } from 'react'
import { BRAND_LINKS, systemsFor } from '../data/links'
import type { CompanyId } from '../data/types'
import { datesFor, rangeText } from '../data/topRange'
import type { TopRange } from '../data/topRange'
import { istToday } from '../data/sheet'
import { businessDate } from '../data/feeds'
import { COMPANIES, accountOf } from '../data/brands'
import { formatShortNumber } from '../data/format'
import { DateRangePicker } from '../components/DateRangePicker'
import { useSheet } from '../context/SheetContext'
import { isMarketingFresh } from '../data/sheet'
import { FinancePanel } from '../components/FinancePanel'
import { TargetKpis } from '../components/TargetKpis'
import { KnowYourCustomer } from '../components/KnowYourCustomer'
import { SystemsPanel } from '../components/SystemsPanel'
import { FounderPanel } from '../components/FounderPanel'
import { LeadsPipeline } from '../components/LeadsPipeline'
import { BrandOpening } from '../components/BrandOpening'
import { CateringTab } from '../components/tabs/CateringTab'
import { GroupTab, GROUP_TABS } from '../components/tabs/GroupTab'
import type { GroupTabKey } from '../components/tabs/GroupTab'

export type WorkspaceTab =
  | 'overview'
  | 'revenue'
  | 'instagram'
  | 'leads'
  | 'audience'
  | 'founder'
  | 'systems'
  | 'catering'
  | GroupTabKey

interface CompanyWorkspaceProps {
  companyId: CompanyId
  onBackToConstellation: () => void
  onSelectCompany: (id: CompanyId) => void
  /** Set when the side menu asks for a tab. */
  jump?: { tab: WorkspaceTab; n: number } | null
}

export function CompanyWorkspace({ companyId, onBackToConstellation, onSelectCompany, jump }: CompanyWorkspaceProps) {
  const company = COMPANIES[companyId]
  const { marketingData, marketingLoading, marketingError } = useSheet()
  const liveMetric = marketingData[accountOf(companyId)]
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
  // The catering wing has enquiries and marketing only: no floor, till or roster.
  const catering = companyId === 'embassyC'
  const [chosenTab, setActiveTab] = useState<WorkspaceTab>('overview')
  const activeTab: WorkspaceTab = catering && chosenTab !== 'marketing' ? 'catering' : chosenTab
  const [dateRange, setDateRange] = useState<TopRange>({ preset: 'this_month' })
  // Sales follow the calendar date; the floor follows the business date, which turns over at 6 AM.
  const dates = datesFor(dateRange, istToday())
  const floor = datesFor(dateRange, businessDate())
  const when = rangeText(dateRange)
  useEffect(() => {
    if (jump) setActiveTab(jump.tab)
  }, [jump])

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
                <span>{company.instagramUsername}{accountOf(companyId) === 'embassyR' ? ' (shared)' : ''}{liveMetric ? ` · ${formatShortNumber(liveMetric.instagramFollowers)}` : ''}</span>
                <span className="text-[10px]">↗</span>
              </a>
              <details className="relative">
                <summary className="inline-flex min-h-[32px] cursor-pointer list-none items-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-soft)]">Links ▾</summary>
                <div className="absolute left-0 z-30 mt-2 flex w-56 flex-col gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-xl">
              {[...(BRAND_LINKS[company.id] ?? []).filter((l) => l.label !== 'Instagram'), ...(catering ? [] : systemsFor(company.id))].map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={l.note}
                  className="flex min-h-[40px] items-center justify-between rounded-xl px-3 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)]"
                >
                  <span>{l.label}</span>
                  <span className="text-[10px]">↗</span>
                </a>
              ))}
                </div>
              </details>
            </div>
          </div>
        </div>

        {/* Right: Health Score Badge & Date Range Filter in One Row */}
        <div className={catering ? 'hidden' : 'flex flex-wrap items-center gap-3'}>
          {/* Clean Segmented Date Range Picker */}
          <DateRangePicker value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {!catering && <BrandOpening key={companyId} companyId={companyId} dates={dates} when={when} />}

      {/* ────────────────── WORKSPACE NAVIGATION TABS ────────────────── */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[var(--line)]">
        {(catering ? [{ key: 'catering', label: 'Enquiries' }, { key: 'marketing', label: 'Marketing' }] : [
          { key: 'overview', label: 'Overview' },
          { key: 'founder', label: 'Founder Desk' },
          ...GROUP_TABS,
          { key: 'systems', label: 'Systems' },
          { key: 'revenue', label: 'Sales' },
          { key: 'instagram', label: 'Instagram Reach' },
          { key: 'leads', label: 'Leads Pipeline' },
          { key: 'audience', label: 'Know Your Customer' },
        ]).map((tab) => {
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as WorkspaceTab)}
              className={`min-h-[40px] whitespace-nowrap rounded-xl px-4 py-2 text-xs font-medium tracking-[0.14em] uppercase transition-all ${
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

      {activeTab === 'overview' && (
        <div className="animate-in fade-in duration-200">
          <TargetKpis key={companyId} companyId={companyId} dates={dates} />
        </div>
      )}

      {activeTab === 'revenue' && (
        <div className="animate-in fade-in duration-200">
          <FinancePanel key={companyId} companyId={companyId} preset={dates} />
        </div>
      )}

      {activeTab === 'leads' && <LeadsPipeline companyId={companyId} preset={dateRange.preset === 'custom' ? 'this_month' : dateRange.preset} />}

      {activeTab === 'audience' && (
        <div className="animate-in fade-in duration-200">
          <KnowYourCustomer key={companyId} companyId={companyId} />
        </div>
      )}

      {activeTab === 'instagram' && (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-soft)]">
          <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">No data source yet</div>
          <p className="mt-2">
            <Phase2Lock />
          </p>
        </div>
      )}

      {activeTab === 'founder' && (
        <div className="animate-in fade-in duration-200">
          <FounderPanel key={companyId} companyId={companyId} />
        </div>
      )}

      {GROUP_TABS.some((t) => t.key === activeTab) && (
        <GroupTab
          key={activeTab}
          companyId={companyId}
          tab={activeTab as GroupTabKey}
          range={{ start: floor.start, end: floor.end, when }}
          onOpenFounderDesk={(id) => { onSelectCompany(id); setActiveTab('founder') }}
        />
      )}

      {activeTab === 'catering' && <CateringTab />}

      {activeTab === 'systems' && (
        <div className="animate-in fade-in duration-200">
          <SystemsPanel companyId={companyId} />
        </div>
      )}

    </div>
  )
}
