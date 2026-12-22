import { useState } from 'react'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { ratingViews } from '../data/founder'
import { RESTAURANTS, businessDate, forOutlet, shortDate } from '../data/feeds'
import { PLATFORMS, isOurOffer, platformOf, rankOf, recentOffers, topCompetitors } from '../data/kpis'
import type { Place } from '../data/kpis'
import type { Row } from '../data/feeds'
import { Card, Empty, LABEL, SERIF, Table, feedGap } from '../components/ui'
import { BrandMark } from '../components/Logos'

const SEND_PLACES = 'a Competitors tab (as_of, outlet_id, name, distance_km, google_rating, google_reviews, zomato_rating)'
const SEND_OFFERS = 'an Offers tab (outlet_id, brand, platform, offer, start_date, end_date), with brand “Us” for your own offers'
// A missing rating is "not rated", never a dash that reads as zero: a competitor with no Zomato
// listing has no Zomato rating, and 0.0 would be a different claim.
const NOT_RATED = <span className="text-[var(--ink-faint)]" title="No rating recorded on this platform">not rated</span>
const star = (v: number | null) => (v === null ? NOT_RATED : `${v.toFixed(1)} ★`)
const num = (v: number | null) => (v === null ? '—' : v.toLocaleString('en-IN'))

function Offers({ rows, none }: { rows: Row[]; none: string }) {
  if (!rows.length) return <p className="text-xs text-[var(--ink-faint)]">{none}</p>
  return (
    <ul className="space-y-2">
      {rows.map((r, i) => (
        <li key={i} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2 text-xs text-[var(--ink)]">
          <b className="block">{r.offer}</b>
          <span className="text-[var(--ink-soft)]">{isOurOffer(r, '') ? '' : `${r.brand} · `}{shortDate(r.start_date)} to {(r.end_date ?? '').trim() ? shortDate(r.end_date) : 'now'}</span>
        </li>
      ))}
    </ul>
  )
}

export function CompetitorView() {
  const [key, setKey] = useState(RESTAURANTS[0].key)
  const { loading } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  const outlet = RESTAURANTS.find((o) => o.key === key)!

  const listings = ratingViews(founder.ratings, key)
  const reviews = listings.reduce((t, r) => t + r.count, 0)
  const { us: usRow, near, far } = topCompetitors(forOutlet(feeds.competitors.rows, key))
  // Our own ratings come from our row in the Competitors tab (distance 0), so one number has one source.
  // The Google figures fall back to the ratings workbook only while that row is missing.
  const us: Place = {
    name: outlet.label,
    km: usRow?.km ?? null,
    google: usRow?.google ?? (reviews ? listings.reduce((t, r) => t + r.latest * r.count, 0) / reviews : null),
    reviews: usRow?.reviews ?? (reviews || null),
    zomato: usRow?.zomato ?? null,
    us: true,
  }
  const rivals = [...near, ...far]
  const board = [us, ...rivals].sort((a, b) => (b.google ?? -1) - (a.google ?? -1) || (b.reviews ?? -1) - (a.reviews ?? -1))
  const placesGap = feedGap(feeds.competitors, SEND_PLACES) ?? (rivals.length ? undefined : `No competitors listed for ${outlet.label}: send ${SEND_PLACES}.`)
  const offers = recentOffers(forOutlet(feeds.offers.rows, key), businessDate())
  const offersGap = feedGap(feeds.offers, SEND_OFFERS)

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={`${SERIF} text-4xl font-bold text-[var(--ink)]`}>Competitor Analysis</h2>
          <p className="text-xs text-[var(--ink-soft)]">Top 10: seven within 3 km and three more within 10 km, best Google rating first.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Restaurant">
          {RESTAURANTS.map((o) => (
            <button key={o.key} type="button" aria-pressed={key === o.key} onClick={() => setKey(o.key)} className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-medium ${key === o.key ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]'}`}>
              <BrandMark brand={o.key} />{o.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? <Empty>Reading the sheet…</Empty> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {([['Google rating', 'google', star(us.google)], ['Google reviews', 'reviews', num(us.reviews)], ['Zomato rating', 'zomato', star(us.zomato)]] as const).map(([label, k, value]) => {
              const r = rankOf(us, rivals, k)
              return (
                <div key={k} className="ac-hero rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <p className={LABEL}>{outlet.label} · {label}</p>
                  <p className={`${SERIF} text-4xl font-bold tabular-nums text-[var(--ink)]`}>{value}</p>
                  <p className="text-xs text-[var(--ink-soft)]">{r ? <>Rank <b className="text-[var(--ink)]">{r.rank}</b> of {r.of}</> : 'No comparison yet'}</p>
                </div>
              )
            })}
          </div>

          <Card title="Where you stand" sub={`${near.length} of 7 listed within 3 km, ${far.length} of 3 within 10 km.`} empty={placesGap}>
            <Table
              head={['Rank', 'Restaurant', 'Distance', 'Google', 'Reviews', 'Zomato']}
              rows={board.map((p, i) => [
                String(i + 1),
                p.us ? <b className="rounded-full bg-[var(--gold-soft)] px-2.5 py-1">{p.name} (you)</b> : p.name,
                p.km === null ? '—' : p.km === 0 ? 'You' : `${p.km.toFixed(1)} km`,
                star(p.google),
                num(p.reviews),
                p.zomato === null ? <span className="text-[var(--ink-faint)]" title="No rating recorded on Zomato">not rated</span> : star(p.zomato),
              ])}
            />
            <p className="mt-2 text-[11px] text-[var(--ink-soft)]">“Not rated” means the competitor has no rating recorded on that platform. It is not a zero.</p>
          </Card>

          <Card title="Offers in the last month" sub="Yours against competitors’, platform by platform." empty={offersGap}>
            <div className="grid gap-4 lg:grid-cols-3">
              {PLATFORMS.filter((p) => offers.some((r) => platformOf(r.platform) === p)).map((p) => {
                const here = offers.filter((r) => platformOf(r.platform) === p)
                return (
                  <div key={p} className="rounded-2xl border border-[var(--line)] p-3">
                    <h4 className={`${SERIF} text-xl font-bold text-[var(--ink)]`}>{p}</h4>
                    <p className={`mb-1 mt-3 ${LABEL}`}>Our offers</p>
                    <Offers rows={here.filter((r) => isOurOffer(r, outlet.label))} none="None listed." />
                    <p className={`mb-1 mt-3 ${LABEL}`}>Competitor offers</p>
                    <Offers rows={here.filter((r) => !isOurOffer(r, outlet.label))} none="None listed." />
                  </div>
                )
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
