import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { CompanyId } from '../data/types'
import { COMPANIES, accountOf } from '../data/brands'
import { istToday, outletFor, rangeFor, summarize } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { ratingViews } from '../data/founder'
import { forOutlet, inr, numbersCollected } from '../data/feeds'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { RangePicker, rangeLabel } from '../components/RangePicker'
import { BrandMark } from '../components/Logos'
import { Delta } from '../components/Tiles'
import { Corners, Rule } from '../components/Ornament'
import { LABEL, SERIF } from '../components/ui'

interface GlobalAdminDashboardProps {
  onSelectCompany: (id: CompanyId) => void
  onBackToConstellation: () => void
}

const BRANDS = [
  { id: 'basque', accent: 'var(--lux-1)' },
  { id: 'kampai', accent: 'var(--lux-2)' },
  { id: 'elan', accent: 'var(--lux-3)' },
  { id: 'vasantkunj', accent: 'var(--lux-4)' },
  { id: 'embassyC', accent: 'var(--lux-5)' },
] as const
const tint = (accent: string) => ({ '--acc': accent }) as CSSProperties

export function GlobalAdminDashboard({ onSelectCompany, onBackToConstellation }: GlobalAdminDashboardProps) {
  const [choice, setChoice] = useState<RangeChoice>({ preset: 'this_month' })
  const { days, marketingData } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  const range = rangeFor(choice, istToday())
  const when = rangeLabel(choice)

  const brands = BRANDS.map(({ id, accent }) => {
    const outlet = outletFor(id)
    const sales = outlet ? summarize(days, outlet, range, istToday()) : null
    const ratings = ratingViews(founder.ratings, id)
    const reviews = ratings.reduce((t, r) => t + r.count, 0)
    return {
      id,
      accent,
      name: COMPANIES[id].name,
      type: COMPANIES[id].type,
      sales,
      info: numbersCollected(feeds.leads.rows, range.start, range.end, id),
      rating: reviews ? ratings.reduce((t, r) => t + r.latest * r.count, 0) / reviews : null,
      reviews,
      followers: marketingData[accountOf(id)]?.instagramFollowers,
    }
  })

  const selling = brands.filter((b) => b.sales && b.sales.totalSales !== null)
  // Section 14 says both figures exclude tax, so the secondary line is total sales net of tax, not the
  // tax-inclusive figure. The bars divide the same measure they label.
  const grossExTax = (b: { sales: { totalSales: number | null; tax: number | null } | null }) =>
    b.sales && b.sales.totalSales !== null ? b.sales.totalSales - (b.sales.tax ?? 0) : 0
  const total = selling.reduce((t, b) => t + grossExTax(b as never), 0)
  const netTotal = selling.length ? selling.reduce((t, b) => t + (b.sales!.netSales ?? 0), 0) : null
  const partial = selling.some((b) => b.sales!.partialDays > 0)
  // What separates the two figures above: gross before discount minus net is the discount taken.
  const discount = netTotal === null ? 0 : Math.max(0, Math.round(total - netTotal))
  const events = forOutlet(feeds.leads.rows, 'embassyC').filter((r) => r.date >= range.start && r.date <= range.end)

  return (
    <div className="ac-lux">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button type="button" onClick={onBackToConstellation} className="ac-glass h-11 w-11 rounded-2xl text-[var(--ink)]" aria-label="Back">←</button>
            <div>
              <div className={LABEL}>Portfolio · every restaurant</div>
              <h2 className={`${SERIF} text-4xl font-bold text-[var(--ink)]`}>God View</h2>
              <Rule className="mt-1 justify-start" />
            </div>
          </div>
          <RangePicker value={choice} onChange={setChoice} />
        </div>

        <section className="ac-neo ac-frame px-6 py-6 sm:px-8" style={{ '--r': '32px', '--acc': 'var(--gold)' } as CSSProperties}>
          <Corners />
          {/* Section 14: total sales and total net sales, excluding tax. Net leads; gross stays visible
              underneath as the secondary line. */}
          <p className={`${LABEL} text-center`}>Net sales excluding tax, {when}</p>
          <p className={`${SERIF} ac-gilt mt-1 text-center text-4xl font-semibold sm:text-6xl`}>{netTotal === null ? '—' : inr(netTotal)}</p>
          <p className="mt-2 text-center text-xs text-[var(--ink-soft)]">
            {/* The headline is net of discount, this line is before it, and the two are only a
                contradiction if the discount is left unnamed. Say it, and say how much. */}
            Total sales before discount <b className="text-[var(--ink)]">{selling.length ? inr(total) : '—'}</b>
            {discount > 0 && <> less <b className="text-[var(--ink)]">{inr(discount)}</b> discount</>}
          </p>
          {total > 0 && (
            <>
              <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                {selling.map((b) => <div key={b.id} title={`${b.name}: ${inr(grossExTax(b as never))}`} style={{ flex: grossExTax(b as never), background: b.accent }} />)}
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-[var(--ink-soft)]">
                {selling.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full" style={{ background: b.accent }} />
                    {b.name} <b className="text-[var(--ink)]">{Math.round((100 * grossExTax(b as never)) / total)}%</b>
                  </span>
                ))}
              </div>
            </>
          )}
          {partial && <p className="mt-2 text-[11px] text-[var(--ink-soft)]">Some days are partial, so totals may be low.</p>}
        </section>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            // The card shows the same net-of-tax figure the headline does, and the share divides the
            // same measure, so the four shares add to 100 and no card can carry a tax-inclusive number.
            const cardValue = b.sales ? grossExTax(b as never) : null
            const share = cardValue != null && total > 0 ? Math.round((100 * cardValue) / total) : null
            return (
              <button key={b.id} type="button" onClick={() => onSelectCompany(b.id)} className="ac-neo ac-frame flex flex-col items-stretch p-5 text-left motion-safe:hover:-translate-y-1" style={tint('var(--gold)')}>
                <Corners size={16} only={['tr']} />
                <div className="flex items-center gap-3">
                  <span className="ac-medal flex h-11 w-11 shrink-0 items-center justify-center rounded-full"><BrandMark brand={b.id} /></span>
                  <span className="min-w-0">
                    <span className={`block ${LABEL}`}>{b.type}</span>
                    <span className={`${SERIF} block truncate text-2xl font-bold leading-tight text-[var(--ink)]`}>{b.name}</span>
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className={`${SERIF} text-3xl font-semibold text-[var(--ink)]`}>{b.sales ? inr(cardValue) : feeds.leads.rows.length ? `${events.length} enquiries` : '—'}</span>
                  {b.sales && <Delta pct={b.sales.growthPct} />}
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[var(--ring-track)]">
                  <div className="h-1.5 rounded-full" style={{ width: `${share ?? 0}%`, background: b.accent }} />
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{b.sales ? (share === null ? 'No sales rows for these dates' : `${share}% of total sales`) : 'Catering wing: no till'}</p>

              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
