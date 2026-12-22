import { useState } from 'react'
import { groupHealth, useBrandHealth } from '../hooks/useBrandHealth'
import { useFeeds } from '../hooks/useFeeds'
import { reviewsAbout } from '../data/kpis'
import { Dialog } from '../components/Dialog'
import { OUTLET_LIST, amount, isDate, isEmbassyRestaurant, outletKey, shortDate, splitNote } from '../data/feeds'
import type { OutletFilter } from '../data/feeds'
import { Card, Empty, LABEL, SERIF, feedGap, Phase2Lock } from '../components/ui'
import { Bars, Donut } from '../components/visuals'
import { BrandMark, ChannelLogo } from '../components/Logos'

const TONE = { Positive: 'var(--sage)', Neutral: 'var(--gold)', Negative: 'var(--crimson)' }
const n = (v: number) => v.toLocaleString('en-IN')
const share = (part: number, whole: number) => (whole ? (100 * part) / whole : 0)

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

/** A filled pie: positive, neutral, negative. */
function Pie({ parts }: { parts: number[] }) {
  const total = parts.reduce((a, b) => a + b, 0)
  let before = 0
  return (
    <svg viewBox="0 0 32 32" className="h-24 w-24" aria-hidden>
      <circle cx="16" cy="16" r="16" fill="var(--bg-soft)" />
      {total > 0 && parts.map((v, i) => {
        const s = share(v, total)
        const offset = 25 - before
        before += s
        return <circle key={i} cx="16" cy="16" r="8" fill="none" strokeWidth="16" pathLength="100" stroke={Object.values(TONE)[i]} strokeDasharray={`${s} ${100 - s}`} strokeDashoffset={offset} />
      })}
    </svg>
  )
}

export function BrandHealthView({ scope, onScope }: { scope: OutletFilter; onScope: (s: OutletFilter) => void }) {
  const h = useBrandHealth(scope)
  const feeds = useFeeds()
  /* The public profile figures, from the marketing capture: one row per business, latest capture wins. */
  interface Profile { key: string | undefined; business: string; handle: string; followers: number | null; posts: number | null; rating: number | null; reviews: number | null; captured: string }
  const profiles = (feeds.snapshot.rows ?? [])
    .map((r) => ({
      key: outletKey(r.business),
      business: (r.business ?? '').trim(),
      handle: (r.instagram_handle ?? '').trim(),
      followers: amount(r.instagram_followers),
      posts: amount(r.instagram_posts),
      rating: amount(r.google_rating),
      reviews: amount(r.google_review_count),
      captured: (r.captured_at_ist ?? '').trim(),
    }))
    .filter((p) => p.key && (scope === 'all' || p.key === scope))
    // One card per outlet: the newest capture wins when the tab carries history.
    .reduce<Profile[]>((acc, p) => {
      const seen = acc.findIndex((x) => x.business === p.business)
      if (seen === -1) acc.push(p)
      else if (p.captured > acc[seen].captured) acc[seen] = p
      return acc
    }, [])
  const capturedAt = profiles.reduce((a, p) => (p.captured > a ? p.captured : a), '')
  const [open, setOpen] = useState<{ term: string; count: number } | null>(null)
  const found = open ? reviewsAbout(h.texts, open.term) : []
  const gap = (rows: unknown[]) => feedGap(h.feed) ?? (rows.length ? undefined : 'No rows for this selection in the BrandHealth tab.')
  const channels = groupHealth(h.rows, 'channel')
  const categories = groupHealth(h.rows, 'category')
  const keywords = groupHealth(h.rows, 'keyword')
  const answered = groupHealth(h.rows, 'response').filter((r) => r.responded !== null)

  const sum = (k: 'positive' | 'neutral' | 'negative' | 'count') => channels.reduce((t, c) => t + c[k], 0)
  const judged = sum('positive') + sum('neutral') + sum('negative')
  const sentiment = (['Positive', 'Negative', 'Neutral'] as const).map((label) => ({ label, v: sum(label.toLowerCase() as 'positive'), pct: share(sum(label.toLowerCase() as 'positive'), judged) }))
  const net = judged ? Math.round(share(sum('positive'), judged) - share(sum('negative'), judged)) : null
  const mode = (word: string) => {
    const mine = channels.filter((c) => c.name.toLowerCase().includes(word))
    const count = mine.reduce((t, c) => t + c.count, 0)
    const rated = mine.filter((c) => c.rating !== null)
    const weight = rated.reduce((t, c) => t + c.count, 0)
    return { count, rating: weight ? rated.reduce((t, c) => t + c.rating! * c.count, 0) / weight : null }
  }

  /* Plain sentences worked out from the rows. Nothing is generated or guessed. */
  const rated = channels.filter((c) => c.rating !== null)
  const weakest = rated.length > 1 ? rated.reduce((a, b) => (b.rating! < a.rating! ? b : a)) : null
  const complained = categories.filter((c) => c.negative > 0).sort((a, b) => share(b.negative, b.count) - share(a.negative, a.count))[0]
  const notes = [
    h.publicRating === null ? null : `Google stands at ${h.publicRating.toFixed(2)} across ${n(h.reviewCount)} reviews.`,
    weakest && `${weakest.name} is the weakest channel at ${weakest.rating!.toFixed(1)} stars.`,
    complained && `${complained.name[0].toUpperCase()}${complained.name.slice(1)} draws the most complaints: ${Math.round(share(complained.negative, complained.count))}% negative.`,
    keywords[0] && `Guests mention “${keywords[0].name}” most often.`,
  ].filter(Boolean)
  const asOf = h.rows.reduce((a, r) => (r.as_of > a ? r.as_of : a), '')

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={`${SERIF} text-4xl font-bold text-[var(--ink)]`}>Brand Health</h2>
          <p className="text-xs text-[var(--ink-soft)]">Reviews, ratings and complaints{asOf ? ` · review export as of ${shortDate(asOf.slice(0, 10))}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Brand">
          {[{ key: 'all' as const, label: 'All brands' }, ...OUTLET_LIST].map((o) => (
            <button key={o.key} type="button" aria-pressed={scope === o.key} onClick={() => onScope(o.key)} className={`flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-medium ${scope === o.key ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]' : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink-soft)]'}`}>
              <BrandMark brand={o.key} />{o.label}
            </button>
          ))}
        </div>
      </div>

      <Card
        title="Public profile"
        sub={capturedAt ? `Google listing and Instagram account, captured ${shortDate(capturedAt.slice(0, 10))} ${capturedAt.slice(11, 16)}.` : 'Google listing and Instagram account.'}
        empty={profiles.length ? undefined : 'locked'}
      >
        <div className="space-y-3">
          {profiles.map((p) => (
            <div key={p.business} className="grid grid-cols-2 gap-3 rounded-2xl bg-[var(--bg-soft)] p-4 sm:grid-cols-5">
              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">{OUTLET_LIST.find((o) => o.key === p.key)?.label ?? p.business}</p>
                <p className="text-[11px] text-[var(--ink-soft)]">{p.handle || '—'}</p>
              </div>
              <div><p className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{p.rating === null ? '—' : p.rating.toFixed(1)}</p><p className={LABEL}>Google rating</p></div>
              <div><p className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{p.reviews === null ? '—' : n(p.reviews)}</p><p className={LABEL}>Google reviews</p></div>
              <div><p className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{p.followers === null ? '—' : n(p.followers)}</p><p className={LABEL}>Instagram followers</p></div>
              <div><p className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{p.posts === null ? '—' : n(p.posts)}</p><p className={LABEL}>Posts</p></div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Reach and impressions" sub="Needs Meta Insights access, which the group has not set up." empty="locked">
        <p className="text-xs text-[var(--ink-soft)]">Reach and impressions are only available from Meta's Insights API.</p>
      </Card>

      {h.loading ? <Empty>Reading the sheet…</Empty> : (
        <>
          {notes.length > 0 && (
            <section className="rounded-2xl border border-[var(--gold)] bg-[var(--surface)] p-5">
              <p className="mb-1 text-xs font-semibold text-[var(--ink)]">✦ At a glance</p>
              <p className="text-sm leading-relaxed text-[var(--ink-soft)]">{notes.join(' ')}</p>
            </section>
          )}

          <Card title={`Overall brand sentiment${judged ? ` (${n(judged)})` : ''}`} sub="Across every review channel." empty={gap(channels)}>
            <div className="flex h-3 overflow-hidden rounded-full bg-[var(--bg-soft)]">
              {sentiment.map((s) => <div key={s.label} style={{ width: `${s.pct}%`, background: TONE[s.label] }} />)}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {sentiment.map((s) => (
                <div key={s.label}>
                  <p className="flex items-center gap-1.5 text-xs text-[var(--ink-soft)]"><i className="h-2.5 w-2.5 rounded-full" style={{ background: TONE[s.label] }} />{s.label}</p>
                  <p className={`${SERIF} text-2xl font-bold tabular-nums text-[var(--ink)]`}>{n(s.v)} <span className="text-sm text-[var(--ink-soft)]">{s.pct.toFixed(1)}%</span></p>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid items-start gap-5 lg:grid-cols-3">
            <div className="space-y-5">
              <Card title="Public reviews" sub="Google, all listings." empty={h.ratings.length ? undefined : 'No Google rating rows for this selection.'}>
                <Rating value={h.publicRating} count={h.reviewCount} noun="Total reviews" />
              </Card>
              <Card title="Dining and delivery" sub="From channels named Dining or Delivery." empty={gap(channels)}>
                <div className="grid grid-cols-2 gap-3">
                  {['Dining', 'Delivery'].map((m) => {
                    const x = mode(m.toLowerCase())
                    return (
                      <div key={m} className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
                        <p className={LABEL}>{m}</p>
                        <p className={`${SERIF} text-3xl font-bold text-[var(--ink)]`}>{x.rating === null ? '—' : `${x.rating.toFixed(1)} ★`}</p>
                        <p className="text-[11px] text-[var(--ink-soft)]">{n(x.count)} reviews</p>
                      </div>
                    )
                  })}
                </div>
              </Card>
            </div>

            <div className="space-y-5">
              <Card title="Private reviews" sub="Your own guest feedback form, last 30 days." empty={h.responses ? undefined : isEmbassyRestaurant(scope) ? splitNote('The feedback form') : 'No in-house feedback in the last 30 days.'}>
                <Rating value={h.privateRating} count={h.responses} noun="Responses" />
              </Card>
              <Card title="Total reviews" sub="By channel." empty={gap(channels)}>
                <Donut label="reviews" slices={channels.map((c) => ({ label: c.name, value: c.count }))} />
              </Card>
            </div>

            <div className="space-y-5">
            <Card title="Review channels" sub="Reviews and rating per source." empty={gap(channels)}>
              <ul className="space-y-2">
                {channels.map((c) => (
                  <li key={c.name} className="flex items-center gap-3 rounded-2xl border border-[var(--line)] px-3 py-2">
                    <ChannelLogo name={c.name} />
                    <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--ink)]">{c.name}</span>
                    <span className="text-right text-xs text-[var(--ink-soft)]"><b className="block text-base tabular-nums text-[var(--ink)]">{c.rating === null ? '—' : `${c.rating.toFixed(1)} ★`}</b>{n(c.count)} reviews</span>
                  </li>
                ))}
              </ul>
            </Card>
              <Card title="Net promoters" sub="Share positive minus share negative." empty={gap(channels)}>
                <p className={`${SERIF} text-5xl font-bold text-[var(--ink)]`}>{net === null ? '—' : `${net}%`}</p>
                <p className="mt-1 text-xs text-[var(--ink-soft)]">
                  <span className="text-[var(--sage)]">{sentiment[0].pct.toFixed(0)}% positive</span> − <span className="text-[var(--crimson)]">{sentiment[1].pct.toFixed(0)}% negative</span>
                </p>
              </Card>
            </div>
          </div>

          <Card title="Category performance" sub="What guests liked and disliked. Tap one to read its reviews." empty={gap(categories)}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((c) => (
                <button key={c.name} type="button" onClick={() => setOpen({ term: c.name, count: c.count })} className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--line)] p-3 text-center hover:border-[var(--gold)]">
                  <p className="text-sm font-semibold capitalize text-[var(--ink)]">{c.name}</p>
                  <Pie parts={[c.positive, c.neutral, c.negative]} />
                  <p className="text-[11px] text-[var(--ink-soft)]">
                    <span className="text-[var(--sage)]">{n(c.positive)} good</span> · {n(c.neutral)} neutral · <span className="text-[var(--crimson)]">{n(c.negative)} bad</span>
                  </p>
                </button>
              ))}
            </div>
          </Card>

          <Card title="Response rate" sub="Reviews you have replied to, by provider." empty={gap(answered)}>
            <Bars rows={answered.map((r) => ({ label: r.name, value: Math.round(share(r.responded!, r.count)), note: `${n(r.responded!)} of ${n(r.count)}` }))} format={(v) => `${v}%`} />
          </Card>

          <Card title="Trending keywords" sub="Words guests use most. Tap one to read the reviews." empty={gap(keywords)}>
            <div className="flex flex-wrap gap-2">
              {keywords.slice(0, 20).map((k) => <button key={k.name} type="button" onClick={() => setOpen({ term: k.name, count: k.count })} className="min-h-[40px] rounded-full bg-[var(--sage-soft)] px-4 text-sm text-[var(--ink)] hover:ring-2 hover:ring-[var(--gold)]">{k.name} <b className="tabular-nums">{n(k.count)}</b></button>)}
            </div>
          </Card>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Google rating by listing" sub="Latest snapshot." empty={h.ratings.length ? undefined : 'No Google rating rows for this selection.'}>
              <Bars rows={h.ratings.map((r) => ({ label: r.listing, value: r.latest, note: `${n(r.count)} reviews` }))} format={(v) => `${v.toFixed(1)} ★`} />
            </Card>
            <Card title="Latest featured reviews" sub="The few Google shows publicly. Names left out." empty={h.featured.length ? undefined : isEmbassyRestaurant(scope) ? 'Google shows Embassy featured reviews as one business; see All brands.' : 'No featured reviews for this selection.'}>
              <ul className="space-y-2 text-xs text-[var(--ink)]">
                {h.featured.map((r) => <li key={r.dedup_key} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2"><b>{r.star_rating} ★</b> {r.review_text}</li>)}
              </ul>
            </Card>
          </div>
        </>
      )}

      {open && (
        <Dialog title={open.term} sub={`${found.length} review${found.length === 1 ? '' : 's'} with text, ${n(open.count)} counted in the export`} onClose={() => setOpen(null)}>
          {found.length ? (
            <ul className="space-y-2">
              {found.map((r, i) => (
                <li key={i} className="rounded-2xl bg-[var(--surface)] px-4 py-3">
                  <p className="text-[11px] text-[var(--ink-soft)]">
                    <b className="text-[var(--gold)]">{r.rating ? `${r.rating} ★` : ''}</b> {r.source}{isDate(r.date?.slice(0, 10)) ? ` · ${shortDate(r.date.slice(0, 10))}` : ''}
                  </p>
                  <p className="mt-1 text-sm text-[var(--ink)]">{r.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Phase2Lock />
          )}
        </Dialog>
      )}
    </div>
  )
}
