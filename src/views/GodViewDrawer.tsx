import { KpiCard } from '../components/KpiCard'
import { BarRow } from '../components/BarRow'
import { AlertCard } from '../components/AlertCard'
import { LinkList } from '../components/LinkList'
import { SYSTEMS, BRAND_LINKS } from '../data/links'
import { fmtL } from '../data/seed'
import type { BizAlert, GroupSummary, MixRow } from '../data/seed'

interface GodViewDrawerProps {
  group: GroupSummary
  alerts: BizAlert[]
  contrib: MixRow[]
  onOpenGlobalDashboard?: () => void
}

const BRAND_NAMES: Record<string, string> = { basque: 'Basque', kampai: 'Kampai', embassyR: 'Embassy Restaurant', embassyC: 'Embassy Catering' }

export function GodViewDrawer({ group, alerts, contrib, onOpenGlobalDashboard }: GodViewDrawerProps) {
  return (
    <>
      <div className="d-eyebrow">All companies · one view</div>
      <div className="d-title">God View</div>
      <div className="d-sub">Everything that needs the owner’s eye — nothing that doesn’t.</div>

      {onOpenGlobalDashboard && (
        <button
          type="button"
          onClick={onOpenGlobalDashboard}
          className="mb-5 flex w-full items-center justify-between rounded-2xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink)] hover:bg-[var(--gold)] hover:text-black transition-all shadow-sm"
        >
          <span>Open Full Portfolio Dashboard</span>
          <span>→</span>
        </button>
      )}

      <div className="d-section">
        <h3>Software &amp; brand pages</h3>
        <LinkList items={[...SYSTEMS, ...Object.entries(BRAND_LINKS).flatMap(([k, ls]) => ls.filter((l) => l.label === 'Website').map((l) => ({ ...l, label: `${BRAND_NAMES[k] ?? k} website` })))]} />
      </div>

      <div className="d-section">
        <h3>The number</h3>
        <div className="kpi-grid">
          <KpiCard v={fmtL(group.revMTD)} l="Group MTD" d="90% of ₹54L target" dir="up"
            insight="10 days left · need ₹5.3L to close · daily run-rate ₹4.1L covers it" />
          <KpiCard v="₹6.4L" l="Recoverable leaks / mo" d="3 identified below" dir="down"
            insight="₹4.9L actionable this week · Basque aggregator fix is the single lever" />
          <KpiCard v="₹86L" l="Catering pipeline" d="18 live deals" dir="up"
            insight="2 deals stalled >10d · ₹11.5L at risk · re-engage this week" />
          <KpiCard v="1.6%" l="Inventory variance" d="Guardrail 2%" dir="up"
            insight="Trending down since Embassy R. par-level reset · Basque bar needs spot-check" />
        </div>
      </div>

      <div className="d-section">
        <h3>Revenue contribution · MTD</h3>
        {contrib.map((row) => (
          <BarRow key={row[0]} row={row} />
        ))}
      </div>

      <div className="d-section">
        <h3>Attention queue · ranked by ₹ impact</h3>
        <div className="alert-list">
          {alerts.map((a) => (
            <AlertCard key={a.t} alert={a} />
          ))}
        </div>
      </div>

      <div className="d-section">
        <h3>People &amp; assets</h3>
        <div className="kpi-grid">
          <KpiCard v="94.2%" l="Attendance · geo-verified" d="187 on shift now" dir="up"
            insight="3 overtime anomalies at Basque kitchen · resolved · watch weekend recurrence" />
          <KpiCard v="₹9.8L" l="Payroll cost MTD" d="20.1% of revenue" dir="up"
            insight="1.9pt below 22% guardrail · Basque kitchen OT is the only variance item" />
          <KpiCard v="₹3.1L" l="Stock on hand · group" d="11 items below par" dir="up"
            insight="11 items below par · wastage down 0.4% since Embassy R. reset" />
          <KpiCard v="4.4★" l="Blended Google rating" d="Embassy R. dragging" dir="down"
            insight="Kampai 4.5★ carrying the avg · Embassy R. 4.3★ needs review routing this week" />
        </div>
      </div>
    </>
  )
}
