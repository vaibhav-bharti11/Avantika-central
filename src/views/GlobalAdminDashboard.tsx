import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { CompanyId } from '../data/types'
import { COMPANIES, accountOf } from '../data/brands'
import { istToday, outletFor, rangeFor, summarize } from '../data/sheet'
import type { RangeChoice } from '../data/sheet'
import { ratingViews } from '../data/founder'
import { forOutlet, inr, numbersCollected } from '../data/feeds'
import { formatShortNumber } from '../data/format'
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
const count = (v: number | null) => (v === null ? '—' : v.toLocaleString('en-IN'))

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
  const total = selling.reduce((t, b) => t + b.sales!.totalSales!, 0)
  const orders = selling.length ? selling.reduce((t, b) => t + (b.sales!.orders ?? 0), 0) : null
  const info = selling.some((b) => b.info !== null) ? selling.reduce((t, b) => t + (b.info ?? 0), 0) : null
  // The two Embassy restaurants share one Instagram account, so it is added once.
  const accounts = [...new Set(BRANDS.map((b) => accountOf(b.id)))].map((a) => marketingData[a]?.instagramFollowers).filter((v) => v !== undefined)
  const followers = accounts.length ? accounts.reduce((t, v) => t + v, 0) : null
  const reviews = brands.reduce((t, b) => t + b.reviews, 0)
  const rating = reviews ? brands.reduce((t, b) => t + (b.rating ?? 0) * b.reviews, 0) / reviews : null
  const partial = selling.some((b) => b.sales!.partialDays > 0)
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
          <p className={`${LABEL} text-center`}>Total sales including tax, {when}</p>
          <p className={`${SERIF} ac-gilt mt-1 text-center text-4xl font-semibold sm:text-6xl`}>{selling.length ? inr(total) : '—'}</p>
          {total > 0 && (
            <>
              <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                {selling.map((b) => <div key={b.id} title={`${b.name}: ${inr(b.sales!.totalSales)}`} style={{ flex: b.sales!.totalSales!, background: b.accent }} />)}
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-[var(--ink-soft)]">
                {selling.map((b) => (
                  <span key={b.id} className="inline-flex items-center gap-1.5">
                    <i className="h-2.5 w-2.5 rounded-full" style={{ background: b.accent }} />
                    {b.name} <b className="text-[var(--ink)]">{Math.round((100 * b.sales!.totalSales!) / total)}%</b>
                  </span>
                ))}
              </div>
            </>
          )}
          {partial && <p className="mt-2 text-[11px] text-[var(--ink-soft)]">Some days are partial, so totals may be low.</p>}
        </section>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {([
            ['Orders', count(orders), 'var(--gold)'],
            [orders === null ? 'Customer info collected' : `Customer numbers for ${count(orders)} bills`, count(info), 'var(--gold)'],
            ['Instagram followers', followers === null ? '—' : formatShortNumber(followers), 'var(--gold)'],
            ['Google rating', rating === null ? '—' : `${rating.toFixed(1)} ★`, 'var(--gold)'],
          ] as const).map(([label, value, accent]) => (
            <div key={label} className="ac-neo px-5 py-4" style={tint(accent)}>
              <div className={LABEL}>{label}</div>
              <div className={`${SERIF} mt-0.5 text-3xl font-semibold text-[var(--ink)] sm:text-4xl`}>{value}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            const share = b.sales?.totalSales != null && total > 0 ? Math.round((100 * b.sales.totalSales) / total) : null
            const tiles: [string, string][] = b.sales
              ? [['Bills', count(b.sales.orders)], ['Customer numbers', count(b.info)], ['Rating', b.rating === null ? '—' : `${b.rating.toFixed(1)} ★`]]
              : [['Booked', feeds.leads.rows.length ? count(events.filter((r) => /^booked$/i.test((r.stage ?? '').trim())).length) : '—'], ['Customer numbers', count(b.info)], ['Rating', b.rating === null ? '—' : `${b.rating.toFixed(1)} ★`]]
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
                  <span className={`${SERIF} text-3xl font-semibold text-[var(--ink)]`}>{b.sales ? inr(b.sales.totalSales) : feeds.leads.rows.length ? `${events.length} enquiries` : '—'}</span>
                  {b.sales && <Delta pct={b.sales.growthPct} />}
                </div>
                <div className="mt-3 h-1.5 rounded-full bg-[var(--ring-track)]">
                  <div className="h-1.5 rounded-full" style={{ width: `${share ?? 0}%`, background: b.accent }} />
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{b.sales ? (share === null ? 'No sales rows for these dates' : `${share}% of total sales`) : 'Catering wing: no till'}</p>
                <div className="ac-inset mt-3 divide-y divide-[var(--line)] rounded-2xl px-3">
                  {tiles.map(([l, v]) => (
                    <span key={l} className="flex items-baseline justify-between gap-2 py-2">
                      <span className="text-xs text-[var(--ink-soft)]">{l}</span>
                      <span className={`${SERIF} text-xl font-semibold text-[var(--ink)]`}>{v}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-[var(--ink-soft)]">
                  {b.followers === undefined ? 'No Instagram follower row' : `${formatShortNumber(b.followers)} Instagram followers${accountOf(b.id) === 'embassyR' ? ' (shared by both Embassys)' : ''}`}
                </p>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
