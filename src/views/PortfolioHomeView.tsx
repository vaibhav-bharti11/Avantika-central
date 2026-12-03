import { useState } from 'react'
import type { CompanyId } from '../data/types'
import type { GroupSummary } from '../data/seed'
import { FinancePanel } from '../components/FinancePanel'
import { PortfolioCard } from '../components/PortfolioCard'
import { ActiveLeakTicker } from '../components/ActiveLeakTicker'

interface PortfolioHomeViewProps {
  group?: GroupSummary
  onSelectCompany: (id: CompanyId) => void
  onViewAlerts?: () => void
}

export function PortfolioHomeView({
  onSelectCompany,
  onViewAlerts,
}: PortfolioHomeViewProps) {
  const [timeRange, setTimeRange] = useState<'today' | 'week' | 'month'>('today')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  return (
    <div className="w-full pb-8">
      {/* ── Top Row of 5 KPI Cards ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <FinancePanel compact />
      </div>

      {/* ── Portfolio Header & Controls ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Section Title & Subtitle */}
          <div>
            <h2 className="font-['Cormorant_Garamond'] text-[32px] font-semibold text-[var(--ink)] leading-tight tracking-normal">
              Our Portfolio
            </h2>
            <p className="text-[12.5px] text-[var(--ink-soft)] mt-0.5 tracking-wide">
              Sheet-connected performance across all brands
            </p>
          </div>

          {/* Controls: Time Pills, Custom Range, View Mode */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Time Filter Pills */}
            <div className="flex items-center rounded-full bg-[var(--surface)] p-1 border border-[var(--line)] shadow-sm">
              <button
                type="button"
                onClick={() => setTimeRange('today')}
                className={`rounded-full px-4 py-1 text-xs font-semibold transition-all ${
                  timeRange === 'today'
                    ? 'bg-[#ad8143] text-white shadow-sm'
                    : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setTimeRange('week')}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
                  timeRange === 'week'
                    ? 'bg-[#ad8143] text-white shadow-sm'
                    : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                Last 7 days
              </button>
              <button
                type="button"
                onClick={() => setTimeRange('month')}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all ${
                  timeRange === 'month'
                    ? 'bg-[#ad8143] text-white shadow-sm'
                    : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                }`}
              >
                This Month
              </button>
            </div>

            {/* Custom Range Button */}
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] shadow-sm hover:border-[var(--gold)] transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-[var(--ink-soft)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>Custom Range</span>
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-2 pl-1 text-xs text-[var(--ink-soft)]">
              <span className="text-[11px] uppercase tracking-wider font-medium text-[var(--ink-faint)]">
                View
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#ad8143] text-white shadow-sm'
                      : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                  title="Grid View"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M4 4h6v6H4zm10 0h6v6h-6zm-10 10h6v6H4zm10 0h6v6h-6z" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#ad8143] text-white shadow-sm'
                      : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                  title="List View"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── 4 Brand Cards Grid ── */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <PortfolioCard
            timeRange={timeRange}
            companyId="kampai"
            onOpenWorkspace={onSelectCompany}
          />
          <PortfolioCard
            timeRange={timeRange}
            companyId="basque"
            onOpenWorkspace={onSelectCompany}
          />
          <PortfolioCard
            timeRange={timeRange}
            companyId="embassyC"
            onOpenWorkspace={onSelectCompany}
          />
          <PortfolioCard
            timeRange={timeRange}
            companyId="embassyR"
            onOpenWorkspace={onSelectCompany}
          />
        </div>
      </div>

      {/* ── Bottom Active Leak Ticker ── */}
      <ActiveLeakTicker onViewAlerts={onViewAlerts} />
    </div>
  )
}
