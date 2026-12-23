import { useState } from 'react'
import { useBrandHealth } from '../hooks/useBrandHealth'
import { useFeeds } from '../hooks/useFeeds'
import { useLeadsCentral } from '../hooks/useLeadsCentral'
import { leadRowFor, leadValue, sumDays, weightedRating } from '../data/leadsCentral'
import { leadsSentence, leadsVerdict } from '../data/leadsSource'
import { OUTLET_LIST, businessDate, isDate, outletKey, shortDate } from '../data/feeds'
import type { OutletFilter } from '../data/feeds'
import { Card, FeedDown, LABEL, NoData, SERIF, feedGap } from '../components/ui'
import { Bars } from '../components/visuals'
import { useFounderData } from '../hooks/useFounderData'
import { parseZomato } from '../data/zomato'
import { isNoListingMarker, parseTripAdvisor } from '../data/tripadvisor'
import type { TripAdvisorReading } from '../data/tripadvisor'
import { BrandMark } from '../components/Logos'

const n = (v: number) => v.toLocaleString('en-IN')

/** Section 9 keeps the outlets only: Kampai, Vasant Kunj, Elan and Basque. Catering comes out of brand health. */
const HEALTH_OUTLETS = OUTLET_LIST.filter((o) => o.key !== 'embassyC')
const activeOutlet = (scope: OutletFilter) => HEALTH_OUTLETS.find((o) => o.key === scope) ?? HEALTH_OUTLETS[0]

function Stars({ value }: { value: number | null }) {
  const width = `${((value ?? 0) / 5) * 100}%`
  return (
    <span className="relative inline-block whitespace-nowrap text-lg leading-none text-[var(--line)]" role="img" aria-label={value === null ? 'no rating' : `${value.toFixed(2)} out of 5`}>
      ★★★★★
      <span aria-hidden className="absolute left-0 top-0 overflow-hidden text-[var(--gold)]" style={{ width }}>★★★★★</span>
    </span>
  )
}

function Rating({ value, count, noun }: { value: number | null; count: number; noun: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <p className={`${SERIF} text-5xl font-bold tabular-nums text-[var(--ink)]`}>{value === null ? '—' : value.toFixed(2)}</p>
        <Stars value={value} />
      </div>
      <div className="text-right">
        <p className={`${SERIF} text-3xl font-bold tabular-nums text-[var(--ink)]`}>{count ? n(count) : '—'}</p>
        <p className={LABEL}>{noun}</p>
      </div>
    </div>
  )
}

/**
 * TripAdvisor has three different nothings and they are not interchangeable: the readings not being
 * readable, no listing existing for the outlet at all, and a listing that exists with a review count
 * but no score yet (Basque, today).
 */
function TripAdvisorProfile({ outlet, reading, readable, readAt }: { outlet: string; reading?: TripAdvisorReading; readable: boolean; readAt: string }) {
  if (!readable) {
    return (
      <div className="rounded-2xl border border-[var(--line)] p-4">
        <p className="text-sm font-semibold text-[var(--ink)]">TripAdvisor</p>
        <div className="mt-2"><FeedDown label="Not connected">The TripAdvisor readings could not be read, so this profile shows nothing rather than a zero.</FeedDown></div>
      </div>
    )
  }
  if (!reading) {
    // Not read yet, which is a fact about us, not about the world. Only an explicit marker may say a
    // listing does not exist.
    return (
      <div className="rounded-2xl border border-[var(--line)] p-4">
        <p className="text-sm font-semibold text-[var(--ink)]">TripAdvisor</p>
        <div className="mt-2">
          <FeedDown label="Not read yet">
            No TripAdvisor reading for {outlet} yet{readAt ? `, the batch last read on ${readAt}` : ''}. This says nothing
            about whether a listing exists.
          </FeedDown>
        </div>
      </div>
    )
  }
  if (isNoListingMarker(reading)) {
    return (
      <div className="rounded-2xl border border-[var(--line)] p-4">
        <p className="text-sm font-semibold text-[var(--ink)]">TripAdvisor</p>
        <div className="mt-2">
          <NoData>The readings say there is no TripAdvisor listing for {outlet}.</NoData>
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-2xl border border-[var(--line)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--ink)]">TripAdvisor</p>
        {reading.url && (
          <a href={reading.url} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)] underline-offset-2 hover:underline">
            Open profile <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
      <p className={`${SERIF} mt-1 text-3xl font-bold tabular-nums text-[var(--ink)]`}>
        {reading.rating === null ? '—' : `${reading.rating.toFixed(1)} ★`}
      </p>
      <p className="text-[11px] text-[var(--ink-soft)]">
        {reading.count === null ? 'Count not read' : `${reading.count} review${reading.count === 1 ? '' : 's'}`}
        {reading.rating === null ? ', and the listing shows no rating yet' : ''}
      </p>
      {reading.ranking && <p className="mt-1 text-[11px] text-[var(--ink-soft)]">Ranked {reading.ranking}</p>}
    </div>
  )
}

/**
 * A profile we can read, or one we cannot. Never a zero rating and never a hidden card: an unread
 * profile says which profile it is and what would make it readable.
 */
function Profile({ name, rating, count, url, missing }: { name: string; rating: number | null; count: number | null; url?: string; missing?: string }) {
  const readable = rating !== null
  return (
    <div className="rounded-2xl border border-[var(--line)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--ink)]">{name}</p>
        {readable && url && (
          <a href={url} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)] underline-offset-2 hover:underline">
            Open profile <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
      {readable ? (
        <>
          <p className={`${SERIF} mt-1 text-3xl font-bold tabular-nums text-[var(--ink)]`}>{rating!.toFixed(1)} <span className="text-base text-[var(--ink-soft)]">★</span></p>
          <p className="text-[11px] text-[var(--ink-soft)]">{count === null ? 'Reviews not read' : `${n(count)} reviews`}</p>
        </>
      ) : (
        <div className="mt-2">
          <FeedDown label="Not connected">{missing ?? `${name} is not connected to this dashboard yet, so there is no rating to show.`}</FeedDown>
        </div>
      )}
    </div>
  )
}

export function BrandHealthView({ scope, onScope }: { scope: OutletFilter; onScope: (s: OutletFilter) => void }) {
  const outlet = activeOutlet(scope)
  const h = useBrandHealth(outlet.key)
  const feeds = useFeeds()
  const { data: founder, failed } = useFounderData()
  const zomato = parseZomato(founder.zomato)[outlet.key]
  const tripadvisor = parseTripAdvisor(founder.tripadvisor)[outlet.key]
  // A tab the reader could not open at all is a different thing from a listing that does not exist.
  const taReadable = !failed.includes('TripAdvisorRatingsDaily')
  const month = businessDate().slice(0, 7)
  const monthStart = `${month}-01`
  const leadsApp = useLeadsCentral(monthStart, businessDate())
  const leadsState = leadsApp.state
  const walkRows = (feeds.leads.rows ?? []).filter((r) => (r.date ?? '') >= monthStart).length
  const leadRow = leadRowFor(leadsApp.snapshot, outlet.key)
  const [stars, setStars] = useState<'5' | '4' | '3' | ''>('')

  // The review-tool export: every review in the month, for this outlet, filtered by the stars chosen.
  const monthReviews = feeds.reviews.rows
    .filter((r) => outletKey(r.outlet_id) === outlet.key && (r.date ?? '').startsWith(month))
    .filter((r) => !stars || Number(r.rating) === Number(stars))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const reviewsGap = feedGap(feeds.reviews) ?? (feeds.reviews.state === 'not_configured' || feeds.reviews.state === 'no_tab'
    ? 'The review export behind this list is not connected yet, so the month’s reviews cannot be listed.'
    : undefined)

  const google = h.ratings
  const googleUrl = google.find((r) => r.url)?.url ?? ''
  const googleCount = google.reduce((t, r) => t + r.count, 0)
  const asOf = h.rows.reduce((a, r) => (r.as_of > a ? r.as_of : a), '') || google[0]?.date || ''

  // In-house reviews: the walk-in app's own feedback figures for the month, with the sheet's copy as a
  // fallback while the app is not connected.
  // The app publishes feedback per day and leaves it out of its totals row, so the month's responses and
  // rating are summed from the day rows, the same helper Operations and Know Your Customer use. Reading
  // the totals row made this card deny the source that has the number.
  const appResponses = sumDays(leadsApp.snapshot, outlet.key, 'feedback_responses') ?? leadValue(leadRow, 'feedback_responses')
  const appRating = weightedRating(leadsApp.snapshot, outlet.key) ?? leadValue(leadRow, 'rating')
  const appFood = leadValue(leadRow, 'avg_food')
  const appService = leadValue(leadRow, 'avg_service')
  const inHouse = appResponses === null ? (h.responses ? { rating: h.privateRating, responses: h.responses, from: 'sheet' as const } : null) : { rating: appRating, responses: appResponses, from: 'app' as const }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={`${SERIF} text-4xl font-bold text-[var(--ink)]`}>Brand Health</h2>
          <p className="text-xs text-[var(--ink-soft)]">
            Public reviews, in-house reviews and the profiles{asOf ? ` · as of ${shortDate(asOf.slice(0, 10))}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Outlet">
          {HEALTH_OUTLETS.map((o) => (
            <button key={o.key} type="button" aria-pressed={outlet.key === o.key} onClick={() => onScope(o.key)} className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-medium ${outlet.key === o.key ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]'}`}>
              <BrandMark brand={o.key} />{o.label}
            </button>
          ))}
        </div>
      </div>

      {/* The three profiles. Google is read from the daily listing readings; the other two have no
          collector yet, so they say so rather than showing a rating we do not have. */}
      <Card title="Profiles" sub={`${outlet.label}, one card per review platform.`} source="google">
        <div className="grid gap-3 sm:grid-cols-3">
          <Profile name="Google" rating={h.publicRating} count={googleCount || null} url={googleUrl || undefined} />
          <Profile name="Zomato" rating={zomato?.dining.rating ?? null} count={zomato?.dining.count ?? null} url={zomato?.url || undefined} missing="Zomato is not reporting this outlet yet, so there is no rating to show rather than a zero." />
          <TripAdvisorProfile outlet={outlet.label} reading={tripadvisor} readable={taReadable} readAt={(founder.tripadvisor.map((r) => (r.captured_local ?? '').trim()).filter(Boolean).sort().pop() ?? '').replace(' Asia/Kolkata', ' IST')} />
        </div>
      </Card>

      {/* Zomato keeps dining and delivery apart, because they are two different scores on one restaurant. */}
      {zomato && (
        <Card title="Zomato" sub={`${outlet.label}, dining and delivery read separately.`} source="zomato">
          <div className="grid gap-3 sm:grid-cols-2">
            {(['dining', 'delivery'] as const).map((which) => {
              const s = zomato[which]
              return (
                <div key={which} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
                  <p className={LABEL}>{which === 'dining' ? 'Dining out' : 'Delivery'}</p>
                  <p className={`${SERIF} text-3xl font-bold tabular-nums text-[var(--ink)]`}>{s.rating === null ? '—' : `${s.rating.toFixed(1)} ★`}</p>
                  <p className="text-[11px] text-[var(--ink-soft)]">{s.count === null ? 'Count not read' : `${n(s.count)} ratings`}</p>
                </div>
              )
            })}
          </div>
          {zomato.captured && <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Read {zomato.captured.replace(' Asia/Kolkata', ' IST')}</p>}
        </Card>
      )}

      {/* Public reviews: the Google figure, the rating by listing, the featured few, and the month. */}
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-1">
          <Card title="Public reviews" sub="Google, this outlet's listings." source="google" empty={google.length ? undefined : 'No Google rating rows for this outlet yet.'}>
            <Rating value={h.publicRating} count={googleCount} noun="Google reviews" />
          </Card>
          <Card title="In-house reviews" sub="Your own guest feedback form, this month." source="leads">
            {inHouse && inHouse.responses ? (
              <>
                <Rating value={inHouse.rating} count={inHouse.responses} noun="Responses" />
                {(appFood !== null || appService !== null) && (
                  <p className="mt-3 text-[11px] text-[var(--ink-soft)]">
                    Food {appFood === null ? '—' : `${appFood.toFixed(1)} ★`} · Service {appService === null ? '—' : `${appService.toFixed(1)} ★`}
                  </p>
                )}
                {inHouse.from === 'sheet' && <p className="mt-2 text-[10px] text-[var(--ink-faint)]">The leads app reports no feedback responses for this month, so this is the dashboard’s copy of the feedback form.</p>}
              </>
            ) : (
              <FeedDown label={leadsVerdict(leadsState, walkRows) === 'not_connected' ? 'Not connected' : 'No data'}>
                {leadsSentence(leadsVerdict(leadsState, walkRows))} Neither it nor the dashboard’s copy of the
                feedback form holds a response for this month, so there is no in-house rating to show.
              </FeedDown>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card title="Google rating by listing" sub="Latest reading per listing." source="google" empty={google.length ? undefined : 'No Google rating rows for this outlet yet.'}>
            <Bars rows={google.map((r) => ({ label: r.listing, value: r.latest, note: `${n(r.count)} reviews` }))} format={(v) => `${v.toFixed(1)} ★`} />
          </Card>
          <Card
            title="Latest featured reviews"
            sub="The few Google shows publicly. Names left out."
            source="google"
            empty={h.featured.length ? undefined : outlet.key === 'elan' || outlet.key === 'vasantkunj'
              ? 'Google holds the Embassy featured reviews under one Embassy business, so neither restaurant can show them alone.'
              : 'Google is not showing featured reviews for this outlet.'}
          >
            <ul className="space-y-2 text-xs text-[var(--ink)]">
              {h.featured.map((r) => <li key={r.dedup_key} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2"><b>{r.star_rating} ★</b> {r.review_text}</li>)}
            </ul>
          </Card>
        </div>
      </div>

      <Card
        title={`Reviews in ${new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))}`}
        sub="Every review received this month, newest first."
        right={
          <label className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            Stars
            <select value={stars} onChange={(e) => setStars(e.target.value as typeof stars)} className="min-h-[36px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2 text-xs text-[var(--ink)]">
              <option value="">All</option>
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
            </select>
          </label>
        }
        gap={reviewsGap}
        gapLabel={feeds.reviews.state === 'not_configured' || feeds.reviews.state === 'no_tab' ? 'Source not connected' : undefined}
      >
        {monthReviews.length ? (
          <ul className="space-y-2">
            {monthReviews.map((r, i) => (
              <li key={`${r.date}-${i}`} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
                <p className="text-[11px] text-[var(--ink-soft)]">
                  <b className="text-[var(--gold)]">{r.rating ? `${r.rating} ★` : '—'}</b> {r.source}
                  {isDate((r.date ?? '').slice(0, 10)) ? ` · ${shortDate(r.date.slice(0, 10))}` : ''}
                </p>
                <p className="mt-1 text-sm text-[var(--ink)]">{r.text || '—'}</p>
              </li>
            ))}
          </ul>
        ) : (
          <NoData>{stars ? `No ${stars}-star reviews for ${outlet.label} this month in the review export.` : `No reviews for ${outlet.label} this month in the review export.`}</NoData>
        )}
      </Card>
    </div>
  )
}
