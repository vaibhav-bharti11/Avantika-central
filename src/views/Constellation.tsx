import { Bubble } from '../components/Bubble'
import { fmtL } from '../data/seed'
import type { BizData, BizKey } from '../data/seed'
import type { CompanyId } from '../data/types'

export type SphereKey = 'group' | BizKey

const POSITIONS: Record<SphereKey, [number, number]> = {
  group: [50, 50],
  basque: [50, 16],
  kampai: [16, 50],
  embassyR: [84, 50],
  embassyC: [50, 84],
}

const ORB_METAS: Record<BizKey, { tag: string; city: string }> = {
  basque: { tag: 'WOODFIRE · 1924', city: 'Dehradun' },
  kampai: { tag: 'IZAKAYA · SAKE', city: 'Aerocity' },
  embassyR: { tag: 'HERITAGE · CP', city: 'New Delhi' },
  embassyC: { tag: 'BANQUETS · GALA', city: 'Delhi + Dun' },
}

const ORBS: BizKey[] = ['basque', 'kampai', 'embassyR', 'embassyC']

interface ConstellationProps {
  biz: BizData
  onOpen: (key: SphereKey) => void
  onDirectWorkspace?: (id: CompanyId) => void
}

export function Constellation({ biz, onOpen, onDirectWorkspace }: ConstellationProps) {
  return (
    <div className="flex flex-col items-center justify-center pt-2 pb-4 select-none">
      {/* ────────────────── CELESTIAL STAGE ────────────────── */}
      <div className="stage-wrap w-full flex justify-center relative">
        {/* Soft Ambient Core Halo */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] rounded-full bg-[radial-gradient(circle,rgba(201,168,76,0.14)_0%,rgba(201,168,76,0.03)_55%,transparent_75%)] pointer-events-none" />

        <div className="stage">
          <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="beam-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.6" />
                <stop offset="50%" stopColor="var(--line)" stopOpacity="0.3" />
                <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.6" />
              </linearGradient>
            </defs>

            {/* Dotted celestial connectors */}
            {ORBS.map((k) => (
              <g key={k}>
                <line
                  x1={50}
                  y1={50}
                  x2={POSITIONS[k][0]}
                  y2={POSITIONS[k][1]}
                  stroke="url(#beam-grad)"
                  strokeWidth="1.2"
                  strokeDasharray="2 4"
                />
                {/* Midpoint celestial pulse dot */}
                <circle
                  cx={(50 + POSITIONS[k][0]) / 2}
                  cy={(50 + POSITIONS[k][1]) / 2}
                  r="1.8"
                  fill="var(--gold)"
                  opacity="0.8"
                />
              </g>
            ))}
          </svg>

          {/* Central God-View Core */}
          <Bubble
            id="b-group"
            name="God View"
            kpi={fmtL(biz.group.revToday)}
            sub="group gross · today"
            score={biz.group.health}
            alerts={biz.group.alerts}
            isGroup
            position={POSITIONS.group}
            onOpen={() => onOpen('group')}
          />

          {/* Surrounding Brand Orbs */}
          {ORBS.map((k) => (
            <Bubble
              key={k}
              id={`b-${k}`}
              name={biz[k].name}
              kpi={fmtL(biz[k].revToday)}
              sub="today"
              score={biz[k].health}
              alerts={biz[k].alerts}
              tag={ORB_METAS[k].tag}
              position={POSITIONS[k]}
              onOpen={() => onOpen(k)}
            />
          ))}
        </div>
      </div>

      {/* ────────────────── COMMAND DOCK (BELOW CONSTELLATION) ────────────────── */}
      <div className="w-full max-w-5xl px-4 sm:px-6 mt-2 space-y-3">
        {/* Helper Hint */}
        <div className="text-center text-[10.5px] uppercase tracking-[0.24em] text-[var(--ink-faint)]">
          Tap central orb for portfolio God View · Tap brand orbs for deep telemetry drawer
        </div>

        {/* Quick Launch Brand Capsules */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {ORBS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onDirectWorkspace ? onDirectWorkspace(k as CompanyId) : onOpen(k)}
              className="group inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] shadow-sm hover:border-[var(--gold)] hover:bg-[var(--bg-soft)] transition-all"
            >
              <span className="font-['Cormorant_Garamond'] font-semibold text-sm">
                {biz[k].name}
              </span>
              <span className="text-[10px] text-[var(--gold)] font-bold">
                {fmtL(biz[k].revToday)}
              </span>
              <span className="text-[10px] text-[var(--ink-faint)] group-hover:translate-x-0.5 transition-transform">
                ↗
              </span>
            </button>
          ))}
        </div>

        {/* Live Recoverable Leaks Ticker */}
        <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2 w-2 rounded-full bg-[var(--crimson)] animate-pulse" />
              <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--crimson)]">
                Active Leak Ticker
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--ink-soft)]">
              <span>
                <strong className="text-[var(--ink)]">Basque:</strong> Aggregator share 34% (Bleed ≈ ₹67K/mo)
              </span>
              <span className="hidden md:inline text-[var(--line)]">|</span>
              <span>
                <strong className="text-[var(--ink)]">Kampai:</strong> Weekday fill at 58% (Gap ≈ ₹2.8L/mo)
              </span>
              <span className="hidden lg:inline text-[var(--line)]">|</span>
              <span className="hidden lg:inline">
                <strong className="text-[var(--ink)]">Catering:</strong> ₹11.5L pipeline stalled &gt;10d
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
