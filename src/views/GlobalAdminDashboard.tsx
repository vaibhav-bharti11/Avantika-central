import type { CompanyId } from '../data/types'
import { formatINR } from '../data/sheet'
import { formatShortNumber } from '../data/format'
import { useBrandStats } from '../hooks/useBrandStats'

interface GlobalAdminDashboardProps {
  onSelectCompany: (id: CompanyId) => void
  onBackToConstellation: () => void
}

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

export function GlobalAdminDashboard({ onSelectCompany, onBackToConstellation }: GlobalAdminDashboardProps) {
  const brands = useBrandStats()
  const withFin = brands.filter((b) => b.month)
  const mtd = withFin.reduce((t, b) => t + (b.month?.totalSales ?? 0), 0)
  const today = withFin.reduce((t, b) => t + (b.today?.totalSales ?? 0), 0)
  const todayKnown = withFin.some((b) => b.today?.totalSales != null)
  const followers = brands.reduce((t, b) => t + (b.followers ?? 0), 0)
  const followerBrands = brands.filter((b) => b.followers !== undefined).length
  const partial = withFin.some((b) => (b.month?.partialDays ?? 0) > 0)

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onBackToConstellation} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]" title="Back">←</button>
        <div>
          <div className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[#ad8143]">Portfolio · all outlets</div>
          <h2 className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">God View</h2>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Sales today (observed)', todayKnown ? formatINR(today) : '—'],
          ['Sales this month (observed)', withFin.length ? formatINR(mtd) : '—'],
          ['Instagram followers', followerBrands ? formatShortNumber(followers) : '—'],
          ['Brands with finance data', `${withFin.length} of ${brands.length}`],
        ].map(([l, v]) => (
          <div key={l} className={CARD}>
            <div className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">{v}</div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{l}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-[var(--ink-soft)]">
        Totals add only the brands that have a linked Petpooja outlet. Embassy Catering has none, so it is not counted.
        {partial ? ' Some days this month are partial (understated), so month totals may be low.' : ''}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        {brands.map((b) => {
          const share = b.month && mtd > 0 && b.month.totalSales !== null ? Math.round((100 * b.month.totalSales) / mtd) : null
          return (
            <section key={b.id} className={CARD}>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">{b.type}</div>
              <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{b.name}</h3>
              {!b.hasFinance && <p className="mt-2 text-xs text-[var(--ink-soft)]">No finance source linked to this brand.</p>}
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-[var(--ink-faint)]">Sales today</dt><dd className="text-base font-semibold text-[var(--ink)]">{b.today ? formatINR(b.today.totalSales) : '—'}</dd></div>
                <div><dt className="text-[var(--ink-faint)]">Sales this month</dt><dd className="text-base font-semibold text-[var(--ink)]">{b.month ? formatINR(b.month.totalSales) : '—'}</dd></div>
                <div><dt className="text-[var(--ink-faint)]">Share of month sales</dt><dd className="text-base font-semibold text-[var(--ink)]">{share === null ? '—' : `${share}%`}</dd></div>
                <div><dt className="text-[var(--ink-faint)]">Instagram followers</dt><dd className="text-base font-semibold text-[var(--ink)]">{b.followers === undefined ? '—' : formatShortNumber(b.followers)}</dd></div>
              </dl>
              <button type="button" onClick={() => onSelectCompany(b.id)} className="mt-4 text-[11px] font-semibold tracking-wider text-[#ad8143] hover:text-[var(--ink)]">View full insights →</button>
            </section>
          )
        })}
      </div>
    </div>
  )
}
