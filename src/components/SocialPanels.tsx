import { useMemo, useState } from 'react'
import type { CompanyId } from '../data/types'
import { formatINR, outletFor, pearson } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { MultiLineCorrelationChart } from './charts/MultiLineCorrelationChart'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

export function RevenueVsSocial({ companyId }: { companyId: CompanyId }) {
  const { days, profileDaily } = useSheet()
  const [withPartial, setWithPartial] = useState(false)
  const outlet = outletFor(companyId)
  const profile = profileDaily[companyId]
  const model = useMemo(() => {
    if (!outlet || !profile?.length) return null
    const rev = new Map<string, number>()
    for (const d of days) if (d.outletId === outlet &&  (withPartial || !d.partial)) rev.set(d.date, d.totalSales)
    const pts = profile
    const joined = pts.filter((x) => rev.has(x.date)).map((x) => ({ date: x.date, label: x.date.slice(5), revenue: rev.get(x.date)!, socialMetric: x.followers }))
    const dayBefore = (d: string) => new Date(Date.parse(d + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10)
    const changes = pts.map((x, i) => (i && pts[i - 1].date === dayBefore(x.date) ? x.followers - pts[i - 1].followers : NaN))
    const xs: number[] = []
    const ys: number[] = []
    pts.forEach((x, i) => {
      if (Number.isFinite(changes[i]) && rev.has(x.date)) {
        xs.push(rev.get(x.date)!)
        ys.push(changes[i])
      }
    })
    const first = pts[0]
    const last = pts[pts.length - 1]
    return { joined, r: pearson(xs, ys), net: first && last ? last.followers - first.followers : null, from: first?.date, to: last?.date, n: xs.length }
  }, [days, profile, outlet, withPartial])

  if (!outlet) return <p className={`${CARD} text-sm`}>No verified finance outlet is linked to this business, so revenue vs social is unavailable.</p>
  if (!model || !model.joined.length)
    return <p className={`${CARD} text-sm`}>No overlapping days of complete revenue and follower history in this range. Follower history starts 21 Oct 2026.</p>
  return (
    <div className={CARD}>
      <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Revenue vs follower growth</h3>
      <p className="text-xs text-[var(--ink-soft)]">
        Daily Total Sales (Petpooja, {withPartial ? 'including partial days' : 'complete days only'}) against Instagram followers (public profile counts, once a day). Uses every day with both, {model.from} to {model.to}, regardless of the date picker. Days with no follower reading are skipped.
      </p>
      <label className="mt-3 flex items-center gap-2 text-xs text-[var(--ink-soft)]">
        <input type="checkbox" checked={withPartial} onChange={(e) => setWithPartial(e.target.checked)} />
        Include partial days (their sales are understated, so the line will dip)
      </label>
      <div className="my-6">
        <MultiLineCorrelationChart data={model.joined} socialMetricLabel="Instagram followers" height={280} />
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs lg:grid-cols-3">
        <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
          <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{model.net === null ? '—' : `${model.net >= 0 ? '+' : ''}${model.net}`}</div>
          <div className="mt-1 uppercase tracking-[0.14em] text-[var(--ink-faint)]">Net followers in range</div>
        </div>
        <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
          <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{formatINR(model.joined.reduce((t, x) => t + x.revenue, 0))}</div>
          <div className="mt-1 uppercase tracking-[0.14em] text-[var(--ink-faint)]">Total Sales on the days shown</div>
        </div>
        <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
          <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{model.r === null ? '—' : model.r.toFixed(2)}</div>
          <div className="mt-1 uppercase tracking-[0.14em] text-[var(--ink-faint)]">Correlation, revenue vs daily follower change ({model.n} consecutive-day pairs)</div>
        </div>
      </div>
      <p className="mt-4 text-[11px] italic text-[var(--ink-faint)]">
        Indicative only. It shows two series moving together, not that posts cause sales. Reach and impressions need Instagram Insights, which is not connected.
      </p>
    </div>
  )
}

export function RecentPosts({ companyId }: { companyId: CompanyId }) {
  const { posts, marketingData } = useSheet()
  const handle = marketingData[companyId]?.instagramUsername
  const list = posts.filter((x) => x.company === companyId).slice(0, 24)
  if (!list.length) return <p className={`${CARD} text-sm`}>No public posts recorded for this business yet.</p>
  return (
    <div className={CARD}>
      <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Recent public posts</h3>
      <p className="mt-1 text-xs text-[var(--ink-soft)]">
        From the public Instagram profile. Until posting dates are recorded, the date shown is when our daily capture first saw the post, not when it was posted. Likes, comments and views show only where the public page exposes them; blank means not visible, not zero. Posts by other accounts that tag or collaborate with the brand are marked.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr>{[list.every((x) => x.datePosted) ? 'Posted' : 'First recorded', 'Type', 'Posted by', 'Caption', 'Likes', 'Comments', 'Views', ''].map((h) => <th key={h} className="border-b border-[var(--line)] px-3 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.url}>
                <td className="whitespace-nowrap px-3 py-2">{x.date || '—'}</td>
                <td className="px-3 py-2 capitalize">{x.type}</td>
                <td className="px-3 py-2">{x.author}{handle && x.author.toLowerCase() !== handle.toLowerCase() ? <span className="ml-1 text-[var(--ink-faint)]">(tagged / collab)</span> : null}</td>
                <td className="max-w-md px-3 py-2">{x.caption ? (x.caption.length > 140 ? x.caption.slice(0, 140) + '…' : x.caption) : '—'}</td>
                <td className="px-3 py-2">{x.likes?.toLocaleString('en-IN') ?? '—'}</td>
                <td className="px-3 py-2">{x.comments?.toLocaleString('en-IN') ?? '—'}</td>
                <td className="px-3 py-2">{x.views?.toLocaleString('en-IN') ?? '—'}</td>
                <td className="px-3 py-2"><a className="underline" href={x.url} target="_blank" rel="noopener noreferrer">Open ↗</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
