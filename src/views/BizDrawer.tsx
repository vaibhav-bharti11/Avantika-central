import { KpiCard } from '../components/KpiCard'
import { BarRow } from '../components/BarRow'
import { AlertCard } from '../components/AlertCard'
import { Sparkline } from '../components/Sparkline'
import { fmtL } from '../data/seed'
import type { Business } from '../data/seed'
import { LinkList } from '../components/LinkList'
import { BRAND_LINKS, systemsFor } from '../data/links'

export function BizDrawer({ biz, bizKey, onOpenWorkspace }: { biz: Business; bizKey: string; onOpenWorkspace?: () => void }) {
  const pct = Math.round((biz.revMTD / biz.targetMTD) * 100)
  return (
    <>
      <div className="d-eyebrow">{biz.type}</div>
      <div className="d-title">{biz.name}</div>
      <div className="d-sub">{biz.city} · Health {biz.health}/100</div>

      {onOpenWorkspace && (
        <button
          type="button"
          onClick={onOpenWorkspace}
          className="mb-5 flex w-full items-center justify-between rounded-2xl border border-[var(--gold)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ink)] hover:bg-[var(--gold)] hover:text-black transition-all shadow-sm"
        >
          <span>Open Full Analytics Workspace</span>
          <span>→</span>
        </button>
      )}

      <div className="d-section">
        <h3>{biz.name} pages</h3>
        <LinkList items={BRAND_LINKS[bizKey] ?? []} />
      </div>

      <div className="d-section">
        <h3>Group software</h3>
        <LinkList items={systemsFor(bizKey)} />
      </div>

      <div className="d-section">
        <h3>Revenue pulse</h3>
        <div className="kpi-grid">
          <KpiCard
            v={fmtL(biz.revToday)}
            l="Today"
            d={pct >= 100 ? 'On target' : `${pct}% of monthly pace`}
            dir={pct >= 100 ? 'up' : 'down'}
            insight={`₹${((biz.targetMTD - biz.revMTD) / 100000).toFixed(1)}L to close the month`}
          />
          <KpiCard
            v={fmtL(biz.revMTD)}
            l={`MTD · ${pct}% of target`}
            d={`Target ${fmtL(biz.targetMTD)}`}
            dir={pct >= 90 ? 'up' : 'down'}
            insight={pct >= 90 ? 'On-pace · daily run-rate holding' : 'Below pace · needs acceleration'}
          />
        </div>
        <Sparkline data={biz.spark} />
        <div style={{ fontSize: 10, letterSpacing: '.16em', textTransform: 'uppercase', color: 'var(--ink-faint)', marginTop: 5 }}>
          last 12 days · gold = latest 3
        </div>
      </div>

      <div className="d-section">
        <h3>Operating signals</h3>
        <div className="kpi-grid">
          {biz.kpis.map((k) => (
            <KpiCard key={k.l} v={k.v} l={k.l} d={k.d} dir={k.dir} insight={k.insight} />
          ))}
        </div>
      </div>

      <div className="d-section">
        <h3>Revenue mix</h3>
        {biz.mix.map((row) => (
          <BarRow key={row[0]} row={row} />
        ))}
      </div>

      <div className="d-section">
        <h3>Needs attention</h3>
        <div className="alert-list">
          {biz.alertsList.map((a) => (
            <AlertCard key={a.t} alert={a} />
          ))}
        </div>
      </div>
    </>
  )
}
