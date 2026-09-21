import { useState } from 'react'
import type { CompanyId } from '../data/types'
import { COMPANIES, COMPANY_HISTORIES } from '../data/analyticsData'
import { BIZ } from '../data/seed'
import { formatRupee, formatShortNumber } from '../data/analyticsService'
import { BarTrendChart } from '../components/charts/BarTrendChart'

interface CompanyComparisonViewProps {
  onSelectCompany: (id: CompanyId) => void
  onBackToConstellation: () => void
}

export function CompanyComparisonView({
  onSelectCompany,
  onBackToConstellation,
}: CompanyComparisonViewProps) {
  const allCompanies: CompanyId[] = ['basque', 'kampai', 'embassyR', 'embassyC']
  const [selectedCompanies, setSelectedCompanies] = useState<CompanyId[]>(allCompanies)

  const toggleCompany = (id: CompanyId) => {
    if (selectedCompanies.includes(id)) {
      if (selectedCompanies.length > 2) {
        setSelectedCompanies(selectedCompanies.filter((c) => c !== id))
      }
    } else {
      setSelectedCompanies([...selectedCompanies, id])
    }
  }

  const comparisonData = selectedCompanies.map((id) => {
    const comp = COMPANIES[id]
    const b = BIZ[id]
    const { social } = COMPANY_HISTORIES[id]
    const latestSocial = social[social.length - 1]
    const reach30d = social.slice(-30).reduce((sum, item) => sum + item.totalReach, 0)
    const storyViews30d = social.slice(-30).reduce((sum, item) => sum + item.totalStoryViews, 0)
    const reelViews30d = social.slice(-30).reduce((sum, item) => sum + item.totalReelViews, 0)

    return {
      id,
      name: comp.name,
      type: comp.type,
      health: b.health,
      alerts: b.alerts,
      revToday: b.revToday,
      revMTD: b.revMTD,
      targetMTD: b.targetMTD,
      targetPct: Math.round((b.revMTD / b.targetMTD) * 100),
      followers: latestSocial.totalFollowers,
      reach30d,
      storyViews30d,
      reelViews30d,
      engagementRate: latestSocial.engagementRate,
    }
  })

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToConstellation}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--gold)] shadow-sm transition-colors"
            title="Return to Constellation Hub"
          >
            ←
          </button>
          <div>
            <span className="text-[10px] uppercase tracking-[0.28em] font-semibold text-[var(--gold)]">
              Cross-Brand Benchmark Matrix
            </span>
            <h2 className="font-['Cormorant_Garamond'] text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] mt-0.5">
              Multi-Company Comparison
            </h2>
          </div>
        </div>

        {/* Company filter chips */}
        <div className="flex flex-wrap items-center gap-2">
          {allCompanies.map((id) => {
            const isSelected = selectedCompanies.includes(id)
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleCompany(id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] transition-all border ${
                  isSelected
                    ? 'border-[var(--gold)] bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                    : 'border-[var(--line)] bg-[var(--bg-soft)] text-[var(--ink-faint)]'
                }`}
              >
                {COMPANIES[id].name}
              </button>
            )
          })}
        </div>
      </div>

      {/* Visual Chart Comparison: Revenue & Reach */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
            MTD Revenue Comparison (₹)
          </h3>
          <BarTrendChart
            data={comparisonData.map((c) => ({
              label: c.name,
              value: c.revMTD,
              sublabel: `${c.targetPct}% target`,
              color: 'gold',
            }))}
            height={200}
            formatValue={formatRupee}
            barWidth={36}
          />
        </div>

        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
            30-Day Instagram Reach (Accounts)
          </h3>
          <BarTrendChart
            data={comparisonData.map((c) => ({
              label: c.name,
              value: c.reach30d,
              color: 'sage',
            }))}
            height={200}
            formatValue={formatShortNumber}
            barWidth={36}
          />
        </div>
      </div>

      {/* Comprehensive Metric Matrix Table */}
      <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm space-y-4">
        <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
          Comparative Performance Ledger
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--line)] text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
                <th className="py-3 px-3">Brand Name</th>
                <th className="py-3 px-3 text-center">Health</th>
                <th className="py-3 px-3 text-right">Today's Rev</th>
                <th className="py-3 px-3 text-right">MTD Revenue</th>
                <th className="py-3 px-3 text-right">Target Pacing</th>
                <th className="py-3 px-3 text-right">Followers</th>
                <th className="py-3 px-3 text-right">30d Reach</th>
                <th className="py-3 px-3 text-right">Story Views</th>
                <th className="py-3 px-3 text-right">Engagement</th>
                <th className="py-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {comparisonData.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--bg-soft)] transition-colors">
                  <td className="py-4 px-3">
                    <div className="font-['Cormorant_Garamond'] text-lg font-bold text-[var(--ink)]">
                      {c.name}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--ink-soft)]">
                      {c.type}
                    </div>
                  </td>
                  <td className="py-4 px-3 text-center">
                    <span
                      className={`font-['Cormorant_Garamond'] text-xl font-bold ${
                        c.health >= 82
                          ? 'text-[var(--sage)]'
                          : c.health < 72
                          ? 'text-[var(--crimson)]'
                          : 'text-[var(--gold)]'
                      }`}
                    >
                      {c.health}
                    </span>
                  </td>
                  <td className="py-4 px-3 text-right font-semibold text-[var(--ink)]">
                    {formatRupee(c.revToday)}
                  </td>
                  <td className="py-4 px-3 text-right font-semibold text-[var(--gold)]">
                    {formatRupee(c.revMTD)}
                  </td>
                  <td className="py-4 px-3 text-right font-semibold text-[var(--sage)]">
                    {c.targetPct}%
                  </td>
                  <td className="py-4 px-3 text-right text-[var(--ink)]">
                    {formatShortNumber(c.followers)}
                  </td>
                  <td className="py-4 px-3 text-right text-[var(--ink)]">
                    {formatShortNumber(c.reach30d)}
                  </td>
                  <td className="py-4 px-3 text-right text-[var(--ink)]">
                    {formatShortNumber(c.storyViews30d)}
                  </td>
                  <td className="py-4 px-3 text-right font-semibold text-[var(--gold)]">
                    {c.engagementRate}%
                  </td>
                  <td className="py-4 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(c.id)}
                      className="rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-colors"
                    >
                      Workspace →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
