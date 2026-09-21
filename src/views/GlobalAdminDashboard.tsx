import type { CompanyId } from '../data/types'
import { COMPANIES } from '../data/analyticsData'
import { BIZ } from '../data/seed'
import { formatRupee } from '../data/analyticsService'
import { BarRow } from '../components/BarRow'
import { AlertCard } from '../components/AlertCard'

interface GlobalAdminDashboardProps {
  onSelectCompany: (id: CompanyId) => void
  onBackToConstellation: () => void
}

export function GlobalAdminDashboard({
  onSelectCompany,
  onBackToConstellation,
}: GlobalAdminDashboardProps) {
  const g = BIZ.group
  const companiesList: CompanyId[] = ['basque', 'kampai', 'embassyR', 'embassyC']
  const groupAlerts = [
    {
      biz: 'Basque',
      t: 'Aggregator commission bleed ≈ ₹67K/mo',
      d: 'Share at 34% and climbing. The in-house digital menu + loyalty push is the direct counter — this is the single largest recoverable leak in the group.',
      tag: 'leak' as const,
    },
    {
      biz: 'Embassy Restaurant',
      t: 'Service-speed reviews dragging rating',
      d: '4.3★ and slipping on weekends. Extend Catering’s smart review routing to the restaurant this week.',
      tag: 'leak' as const,
    },
    {
      biz: 'Kampai',
      t: 'Weekday fill at 58%',
      d: 'Tue–Thu underutilisation is the quiet revenue gap — roughly ₹2.8L/month at current APC.',
      tag: 'leak' as const,
    },
    {
      biz: 'Embassy Catering',
      t: '₹11.5L pipeline stalled at proposal',
      d: 'Two deals idle >10 days. Re-engagement sequence queued with complimentary tasting invitations.',
      tag: 'watch' as const,
    },
    {
      biz: 'Group',
      t: 'Attendance 94.2% · payroll variance nil',
      d: 'Geo-attendance clean across 4 outlets. 3 overtime anomalies at Basque kitchen auto-flagged, resolved.',
      tag: 'win' as const,
    },
    {
      biz: 'Group',
      t: 'Inventory variance 1.6% (guardrail 2%)',
      d: 'Wastage trending down at Embassy Restaurant after par-level reset. Basque bar variance worth one spot-audit.',
      tag: 'win' as const,
    },
  ]

  const contribRows: [string, number, '' | 'sage' | 'crim'][] = [
    ['Basque', 41, 'sage'],
    ['Embassy Restaurant', 23, ''],
    ['Kampai', 19, ''],
    ['Embassy Catering', 17, ''],
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--line)] pb-6">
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
              Portfolio Intelligence Hub · 4 Outlets
            </span>
            <h2 className="font-['Cormorant_Garamond'] text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] mt-0.5">
              God View — All Companies
            </h2>
          </div>
        </div>

        <div className="text-right">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
            Portfolio Health
          </div>
          <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--sage)]">
            81<small className="text-base text-[var(--ink-faint)]">/100</small>
          </div>
        </div>
      </div>

      {/* Group Macro Numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
            Group Revenue Today
          </div>
          <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
            {formatRupee(g.revToday)}
          </div>
          <div className="text-xs text-[var(--sage)] mt-1">▲ +7.2% vs last week</div>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
            Group Revenue MTD
          </div>
          <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)] mt-1">
            {formatRupee(g.revMTD)}
          </div>
          <div className="text-xs text-[var(--sage)] mt-1">90% of ₹54L target</div>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
            Recoverable Leaks / Mo
          </div>
          <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--crimson)] mt-1">
            ₹6.4L
          </div>
          <div className="text-xs text-[var(--crimson)] mt-1">3 active leaks identified</div>
        </div>

        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ink-faint)]">
            Combined Followers
          </div>
          <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--gold)] mt-1">
            124.3K
          </div>
          <div className="text-xs text-[var(--sage)] mt-1">Across 4 Instagram accounts</div>
        </div>
      </div>

      {/* Companies Performance Grid Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)]">
            Managed Brands Portfolio
          </h3>
          <span className="text-xs text-[var(--ink-soft)]">
            Click "View Full Insights" to enter dedicated workspace
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {companiesList.map((id) => {
            const comp = COMPANIES[id]
            const b = BIZ[id]
            return (
              <div
                key={id}
                className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[var(--gold)]">
                        {comp.type}
                      </span>
                      <h4 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mt-0.5">
                        {comp.name}
                      </h4>
                      <p className="text-xs text-[var(--ink-soft)]">{comp.city}</p>
                    </div>

                    <div className="text-right">
                      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                        {formatRupee(b.revToday)}
                      </div>
                      <div className="text-[9.5px] uppercase tracking-[0.16em] text-[var(--ink-faint)]">
                        Today's Revenue
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 my-5 pt-4 border-t border-[var(--line)] text-center">
                    <div className="rounded-xl bg-[var(--bg-soft)] p-2.5">
                      <div className="font-['Cormorant_Garamond'] text-xl font-bold text-[var(--ink)]">
                        {b.health}
                      </div>
                      <div className="text-[9px] uppercase tracking-wider text-[var(--ink-faint)]">
                        Health
                      </div>
                    </div>

                    <div className="rounded-xl bg-[var(--bg-soft)] p-2.5">
                      <div className="font-['Cormorant_Garamond'] text-xl font-bold text-[var(--gold)]">
                        {formatRupee(b.revMTD)}
                      </div>
                      <div className="text-[9px] uppercase tracking-wider text-[var(--ink-faint)]">
                        MTD Rev
                      </div>
                    </div>

                    <div className="rounded-xl bg-[var(--bg-soft)] p-2.5">
                      <div
                        className={`font-['Cormorant_Garamond'] text-xl font-bold ${
                          b.alerts > 0 ? 'text-[var(--crimson)]' : 'text-[var(--sage)]'
                        }`}
                      >
                        {b.alerts}
                      </div>
                      <div className="text-[9px] uppercase tracking-wider text-[var(--ink-faint)]">
                        Alerts
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCompany(id)}
                  className="mt-2 w-full rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--bg)] transition-all"
                >
                  View Full Insights →
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Portfolio Revenue Contribution & Ranked Attention Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
            Revenue Contribution · MTD
          </h3>
          <div className="space-y-3">
            {contribRows.map((row) => (
              <BarRow key={row[0]} row={row} />
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-[var(--line)]">
            <h4 className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--ink-faint)] mb-3">
              People &amp; Physical Assets
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-3.5">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  94.2%
                </div>
                <div className="text-[9.5px] uppercase tracking-wider text-[var(--ink-faint)]">
                  Geo Attendance
                </div>
                <div className="text-xs text-[var(--sage)] mt-1">187 on shift now</div>
              </div>

              <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-3.5">
                <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                  20.1%
                </div>
                <div className="text-[9.5px] uppercase tracking-wider text-[var(--ink-faint)]">
                  Payroll / Rev
                </div>
                <div className="text-xs text-[var(--sage)] mt-1">Under 22% ceiling</div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-sm">
          <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)] mb-4">
            Group Attention Queue · Ranked by ₹ Impact
          </h3>
          <div className="space-y-3">
            {groupAlerts.map((a) => (
              <AlertCard key={a.t} alert={a} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
