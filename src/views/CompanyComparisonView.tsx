import type { CompanyId } from '../data/types'
import { formatINR } from '../data/sheet'
import { formatShortNumber } from '../data/format'
import { useBrandStats } from '../hooks/useBrandStats'

interface Props {
  onSelectCompany: (id: CompanyId) => void
  onBackToConstellation: () => void
}

export function CompanyComparisonView({ onSelectCompany, onBackToConstellation }: Props) {
  const brands = useBrandStats()
  const max = Math.max(...brands.map((b) => b.month?.totalSales ?? 0), 1)
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onBackToConstellation} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]" title="Back">←</button>
        <div>
          <div className="text-[10px] uppercase tracking-[0.24em] font-semibold text-[#ad8143]">Cross-brand comparison</div>
          <h2 className="font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">Multi-Company Comparison</h2>
        </div>
      </div>

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h3 className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[var(--ink-faint)]">Sales this month (observed)</h3>
        <div className="mt-4 space-y-3">
          {brands.map((b) => (
            <div key={b.id} className="flex items-center gap-3 text-xs">
              <div className="w-40 text-[var(--ink)]">{b.name}</div>
              <div className="h-3 flex-1 rounded-full bg-[var(--bg-soft)]">
                <div className="h-3 rounded-full" style={{ width: `${b.month?.totalSales ? (100 * b.month.totalSales) / max : 0}%`, background: 'var(--gold)' }} />
              </div>
              <div className="w-32 text-right text-[var(--ink-soft)]">{b.month ? formatINR(b.month.totalSales) : 'No finance source'}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-x-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <table className="w-full text-left text-xs">
          <thead className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            <tr>
              {['Brand', 'Sales today', 'Sales this month', 'Orders this month', 'Followers', 'IG posts', 'Google rating', 'Google reviews', ''].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b.id} className="border-t border-[var(--line)]">
                <td className="px-4 py-3 font-semibold text-[var(--ink)]">{b.name}<div className="font-normal text-[var(--ink-faint)]">{b.type}</div></td>
                <td className="px-4 py-3">{b.today ? formatINR(b.today.totalSales) : '—'}</td>
                <td className="px-4 py-3">{b.month ? formatINR(b.month.totalSales) : '—'}</td>
                <td className="px-4 py-3">{b.month?.orders != null ? b.month.orders.toLocaleString('en-IN') : '—'}</td>
                <td className="px-4 py-3">{b.followers === undefined ? '—' : formatShortNumber(b.followers)}</td>
                <td className="px-4 py-3">{b.posts === undefined ? '—' : formatShortNumber(b.posts)}</td>
                <td className="px-4 py-3">{b.rating === undefined ? '—' : `${b.rating.toFixed(1)} ★`}</td>
                <td className="px-4 py-3">{b.reviews === undefined ? '—' : formatShortNumber(b.reviews)}</td>
                <td className="px-4 py-3"><button type="button" onClick={() => onSelectCompany(b.id)} className="font-semibold text-[#ad8143]">Workspace →</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-[var(--ink-soft)]">Real sheet values only. A dash means the sheet has no value. Embassy Catering has no linked finance outlet. Partial days understate sales.</p>
    </div>
  )
}
