import { useState } from 'react'
import type { CompanyId } from '../data/types'
import { useSheet } from '../context/SheetContext'
import { formatINR, outletFor, summarize } from '../data/sheet'

interface PortfolioCardProps {
  companyId: CompanyId
  onOpenWorkspace: (id: CompanyId) => void
  timeRange?: 'today' | 'week' | 'month'
}

const BRAND_CARDS_CONFIG: Record<
  CompanyId,
  {
    image: string
    emblem: {
      type: 'kanji' | 'tree' | 'cloche' | 'heritage'
      text?: string
      sub: string
      title: string
    }
    badge?: string
    revToday: string
    revDelta: { text: string; isUp: boolean }
    healthScore: number
    healthColor: string
    metric1: { icon: 'user' | 'calendar'; label: string; value: string; delta: string }
    metric2: { icon: 'instagram'; label: string; value: string; delta: string }
    metric3: { icon: 'chart'; label: string; value: string; delta: string }
  }
> = {
  kampai: {
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
    emblem: {
      type: 'kanji',
      text: '絣',
      sub: 'IZAKAYA · SAKE',
      title: 'KAMPAI',
    },
    badge: 'Needs Attention',
    revToday: '₹74K',
    revDelta: { text: '▼ -12% vs yesterday', isUp: false },
    healthScore: 71,
    healthColor: '#c84444',
    metric1: { icon: 'user', label: 'FOOTFALL', value: '142', delta: '▲ 6%' },
    metric2: { icon: 'instagram', label: 'IG REACH', value: '12.4K', delta: '▲ 18%' },
    metric3: { icon: 'chart', label: 'FOLLOWERS', value: '8.7K', delta: '▲ 2.1%' },
  },
  basque: {
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
    emblem: {
      type: 'tree',
      sub: 'WOODFIRE · 1928',
      title: 'BASQUE',
    },
    revToday: '₹1.7L',
    revDelta: { text: '▲ +9% vs yesterday', isUp: true },
    healthScore: 84,
    healthColor: '#4a825e',
    metric1: { icon: 'user', label: 'FOOTFALL', value: '312', delta: '▲ 14%' },
    metric2: { icon: 'instagram', label: 'IG REACH', value: '28.3K', delta: '▲ 22%' },
    metric3: { icon: 'chart', label: 'FOLLOWERS', value: '18.6K', delta: '▲ 4.8%' },
  },
  embassyC: {
    image: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
    emblem: {
      type: 'cloche',
      sub: 'BANQUETS · GALA',
      title: 'EMBASSY CATERING',
    },
    revToday: '₹74K',
    revDelta: { text: '▲ +5% vs yesterday', isUp: true },
    healthScore: 88,
    healthColor: '#4a825e',
    metric1: { icon: 'calendar', label: 'EVENTS', value: '4', delta: '▲ 33%' },
    metric2: { icon: 'instagram', label: 'IG REACH', value: '16.1K', delta: '▲ 11%' },
    metric3: { icon: 'chart', label: 'FOLLOWERS', value: '11.2K', delta: '▲ 3.9%' },
  },
  embassyR: {
    image: 'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=800&q=80',
    emblem: {
      type: 'heritage',
      sub: 'HERITAGE · CP',
      title: 'EMBASSY RESTAURANT',
    },
    revToday: '₹96K',
    revDelta: { text: '▲ +11% vs yesterday', isUp: true },
    healthScore: 77,
    healthColor: '#ad8143',
    metric1: { icon: 'user', label: 'FOOTFALL', value: '268', delta: '▲ 9%' },
    metric2: { icon: 'instagram', label: 'IG REACH', value: '21.7K', delta: '▲ 16%' },
    metric3: { icon: 'chart', label: 'FOLLOWERS', value: '14.5K', delta: '▲ 4.2%' },
  },
}

export function PortfolioCard({ companyId, onOpenWorkspace, timeRange = 'today' }: PortfolioCardProps) {
  const cfg = BRAND_CARDS_CONFIG[companyId]
  const sheet = useSheet()
  const outlet = outletFor(companyId)
  const preset = timeRange === 'today' ? 'today' : timeRange === 'week' ? '7d' : 'this_month'
  const fin = summarize(outlet ? sheet.days : [], outlet, preset)
  const mk = sheet.marketingData[companyId]
  const fmtK = (n?: number) => (n === undefined ? '—' : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n))
  const live = {
    rev: outlet ? formatINR(fin.totalSales) : '—',
    revNote: outlet ? (fin.growthPct === null ? 'Growth n/a (incomplete or partial period)' : `${fin.growthPct >= 0 ? '▲' : '▼'} ${fin.growthPct.toFixed(1)}% net vs previous period`) : 'No verified finance outlet',
    orders: outlet && fin.orders !== null ? fin.orders.toLocaleString('en-IN') : '—',
    followers: mk ? mk.instagramFollowers.toLocaleString('en-IN') : '—',
    posts: mk ? mk.instagramPosts.toLocaleString('en-IN') : '—',
  }
  void fmtK
  const [, setHovered] = useState(false)

  return (
    <div
      className="group relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface)] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 hover:shadow-xl hover:border-[var(--gold)]/60"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* ── Top Atmospheric Banner ── */}
      <div className="relative h-[215px] w-full overflow-hidden bg-neutral-900">
        {/* Background Image */}
        <img
          src={cfg.image}
          alt={cfg.emblem.title}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />

        {/* Gradient Scrim - calibrated for perfect text contrast without washing out the photo */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/30" />

        {/* Top Badges & Arrow Action */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-10">
          {cfg.badge ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-md border border-white/10 shadow">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e05353] animate-pulse" />
              {cfg.badge}
            </span>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={() => onOpenWorkspace(companyId)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-black shadow-md transition-transform duration-200 group-hover:scale-110 hover:bg-[#ad8143] hover:text-white"
            title={`Open ${cfg.emblem.title} Workspace`}
          >
            <span className="text-xs font-bold leading-none">↗</span>
          </button>
        </div>

        {/* Centered Brand Emblem & Typography */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-4 z-10 pt-2 pointer-events-none">
          {/* Emblem Icon / Kanji */}
          {cfg.emblem.type === 'kanji' && (
            <div className="text-3xl font-light tracking-widest text-white drop-shadow-md mb-1 font-serif">
              {cfg.emblem.text}
            </div>
          )}

          {cfg.emblem.type === 'tree' && (
            <svg className="w-8 h-8 text-white/95 drop-shadow-md mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-7m0 0a5 5 0 005-5c0-2.5-2-4.5-5-4.5S7 6.5 7 9a5 5 0 005 5z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 14a4 4 0 014-4m-4 4a4 4 0 00-4-4" />
            </svg>
          )}

          {cfg.emblem.type === 'cloche' && (
            <svg className="w-8 h-8 text-white/95 drop-shadow-md mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM3 18h18M4 18a8 8 0 0116 0" />
            </svg>
          )}

          {cfg.emblem.type === 'heritage' && (
            <svg className="w-8 h-8 text-white/95 drop-shadow-md mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M6 10v11M10 10v11M14 10v11M18 10v11M12 3L2 10h20L12 3z" />
            </svg>
          )}

          <div className="text-[9px] uppercase tracking-[0.24em] text-white/80 font-medium">
            {cfg.emblem.sub}
          </div>

          <h3 className="font-['Cormorant_Garamond'] text-xl font-bold tracking-[0.16em] uppercase text-white drop-shadow-md mt-0.5">
            {cfg.emblem.title}
          </h3>
        </div>
      </div>

      {/* ── Card Content Body ── */}
      <div className="p-4 space-y-3.5">
        {/* Row 1: Revenue Today & Health Score */}
        <div className="grid grid-cols-2 gap-2 pb-3 border-b border-[var(--line)]">
          <div>
            <span className="text-[9px] uppercase tracking-[0.18em] font-medium text-[var(--ink-faint)]">
              Revenue Today
            </span>
            <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)] mt-0.5">
              {live.rev}
            </div>
            <div
              className={`text-[10.5px] font-semibold mt-0.5 ${
                cfg.revDelta.isUp ? 'text-[var(--sage)]' : 'text-[var(--crimson)]'
              }`}
            >
              {live.revNote}
            </div>
          </div>

          <div>
            <span className="text-[9px] uppercase tracking-[0.18em] font-medium text-[var(--ink-faint)]">
              Health Score
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">
                —
              </span>
              <span className="text-xs text-[var(--ink-faint)]">unavailable</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ring-track)]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: '0%',
                  backgroundColor: cfg.healthColor,
                }}
              />
            </div>
          </div>
        </div>

        {/* Row 2: Three Mini Social/Operations KPIs */}
        <div className="grid grid-cols-3 gap-1 text-center text-xs pb-1">
          {/* Metric 1 */}
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-[var(--ink-faint)] font-medium">
              {cfg.metric1.icon === 'calendar' ? (
                <svg className="w-3 h-3 text-[var(--ink-faint)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              ) : (
                <svg className="w-3 h-3 text-[var(--ink-faint)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              )}
              <span>ORDERS</span>
            </div>
            <div className="font-bold text-[var(--ink)] mt-0.5 text-[13px]">
              {live.orders}
            </div>
            <div className="text-[9.5px] text-[var(--sage)] font-semibold">
              {'\u00a0'}
            </div>
          </div>

          {/* Metric 2 */}
          <div className="flex flex-col items-center border-x border-[var(--line)] px-1">
            <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-[var(--ink-faint)] font-medium">
              <svg className="w-3 h-3 text-[var(--ink-faint)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
              <span>IG POSTS</span>
            </div>
            <div className="font-bold text-[var(--ink)] mt-0.5 text-[13px]">
              {live.posts}
            </div>
            <div className="text-[9.5px] text-[var(--sage)] font-semibold">
              {'\u00a0'}
            </div>
          </div>

          {/* Metric 3 */}
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1 text-[8.5px] uppercase tracking-wider text-[var(--ink-faint)] font-medium">
              <svg className="w-3 h-3 text-[var(--ink-faint)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 20V10M12 20V4M6 20v-6" />
              </svg>
              <span>FOLLOWERS</span>
            </div>
            <div className="font-bold text-[var(--ink)] mt-0.5 text-[13px]">
              {live.followers}
            </div>
            <div className="text-[9.5px] text-[var(--sage)] font-semibold">
              {'\u00a0'}
            </div>
          </div>
        </div>

        {/* Row 3: Card Footer CTA & 3-dots */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={() => onOpenWorkspace(companyId)}
            className="text-[11px] font-semibold text-[#ad8143] hover:text-[var(--ink)] flex items-center gap-1 tracking-wider transition-colors"
          >
            <span>View Full Insights</span>
            <span>→</span>
          </button>
          <span className="text-xs text-[var(--ink-faint)] cursor-pointer hover:text-[var(--ink)]">
            •••
          </span>
        </div>
      </div>
    </div>
  )
}
