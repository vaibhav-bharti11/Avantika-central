import type { CompanyId } from '../data/types'
import type { DateRange } from '../data/sheet'
import { useSheet } from '../context/SheetContext'
import { useFounderData } from '../hooks/useFounderData'
import { useFeeds } from '../hooks/useFeeds'
import { groupHealth } from '../hooks/useBrandHealth'
import { istToday, outletFor, summarize } from '../data/sheet'
import { ratingViews } from '../data/founder'
import { amount, forOutlet, isEmbassyRestaurant, outletKey, shortDate, splitNote } from '../data/feeds'
import type { OutletKey } from '../data/feeds'
import { billTarget } from '../data/kpis'
import { useKpiTargets } from '../hooks/useKpiTargets'
import { useCentralNumbers } from '../hooks/useCentralNumbers'
import { Empty, LABEL, SERIF } from './ui'
import { PANEL } from './Tiles'

const OUTLET_LABEL: Record<string, string> = { kampai: 'Kampai', elan: 'Embassy Elan', vasantkunj: 'Embassy Vasant Kunj', basque: 'Basque' }

const Status = ({ met, text }: { met: boolean | null; text: string }) => (
  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${met === null ? 'bg-[var(--bg-soft)] text-[var(--ink-soft)]' : met ? 'bg-[var(--sage-soft)] text-[var(--sage)]' : 'bg-[var(--crimson-soft)] text-[var(--crimson)]'}`}>{text}</span>
)

/** A count that should reach a share of the bills. */
function Share({ title, got, bills, gap, pct }: { title: string; got: number | null; bills: number | null; gap: string; pct: number | null }) {
  const target = pct === null ? null : billTarget(bills, pct / 100)
  const met = got !== null && target !== null && target > 0 ? got >= target : null
  return (
    <section className={`${PANEL} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>{title}</h4>
        <Status met={met} text={met === null ? 'No data' : met ? 'Achieved' : `Short by ${(target! - got!).toLocaleString('en-IN')}`} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <p className={`${SERIF} text-4xl font-bold tabular-nums text-[var(--ink)]`}>{got === null ? '—' : got.toLocaleString('en-IN')}</p>
          <p className={LABEL}>Achieved</p>
        </div>
        <div className="text-right">
          <p className={`${SERIF} text-4xl font-bold tabular-nums text-[var(--ink-soft)]`}>{target === null ? '—' : target.toLocaleString('en-IN')}</p>
          <p className={LABEL}>Target</p>
        </div>
      </div>
      <div className="mt-3 h-2.5 rounded-full bg-[var(--ring-track)]">
        <div className="h-2.5 rounded-full" style={{ width: `${got !== null && target ? Math.min(100, (100 * got) / target) : 0}%`, background: met ? 'var(--sage)' : 'var(--crimson)' }} />
      </div>
      <p className="mt-2 text-xs text-[var(--ink-soft)]">
        {bills === null ? 'No bills for these dates.' : pct === null ? 'No target set for these dates.' : `${pct}% of ${bills.toLocaleString('en-IN')} bills.`}
        {got !== null && bills ? ` Collected from ${Math.round((100 * got) / bills)}% of bills.` : ''}
      </p>
      {got === null && <div className="mt-2"><Empty>{gap}</Empty></div>}
    </section>
  )
}

/** The outlet's scorecard for the chosen dates. */
export function TargetKpis({ companyId, dates }: { companyId: CompanyId; dates: DateRange }) {
  const { days, sys, loading } = useSheet()
  const { data: founder } = useFounderData()
  const feeds = useFeeds()
  const key = companyId as Exclude<OutletKey, 'embassy'>
  const outlet = outletFor(companyId)!
  const { targets } = useKpiTargets(outlet)
  const { start, end } = dates
  const bills = summarize(days, outlet, dates, istToday()).orders

  // Numbers collected come from the central table the collector fills, not the sheet: the sheet's
  // Leads tab is weeks stale and a ratio against it compares two different months.
  const centralNumbers = useCentralNumbers(start, end)
  const info = centralNumbers[OUTLET_LABEL[key]] ?? null
  const forms = (sys.SysFeedbackDaily ?? []).filter((r) => outletKey(r.outlet) === key)
  const feedbacks = forms.length ? forms.filter((r) => r.date_ist >= start && r.date_ist <= end).reduce((t, r) => t + (amount(r.responses) ?? 0), 0) : null

  const listings = ratingViews(founder.ratings, companyId)
  const reviews = listings.reduce((t, r) => t + r.count, 0)
  const google = reviews ? listings.reduce((t, r) => t + r.latest * r.count, 0) / reviews : null
  const zomatoRows = groupHealth(forOutlet(feeds.health.rows, key), 'channel').filter((c) => /zomato/i.test(c.name) && c.rating !== null)
  const zomatoCount = zomatoRows.reduce((t, c) => t + c.count, 0)
  const zomato = zomatoCount ? zomatoRows.reduce((t, c) => t + c.rating! * c.count, 0) / zomatoCount : null

  if (loading) return <p className="text-sm text-[var(--ink-soft)]">Reading the sheet…</p>

  return (
    <div className="space-y-3">
      <div>
        <h3 className={`${SERIF} text-3xl font-bold text-[var(--ink)]`}>Target against achievement</h3>
        <p className="text-xs text-[var(--ink-soft)]">{shortDate(start)} to {shortDate(end)}. Ratings are the latest reading.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Share title="Customer numbers collected" pct={targets.customer_info_pct} got={info} bills={bills} gap="Send a Leads tab (date, outlet_id, source, name, phone, nature, event_date, stage, stage_updated_on, notes)." />
        <Share title="Feedbacks" pct={targets.feedbacks_pct} got={feedbacks} bills={bills} gap={isEmbassyRestaurant(key) ? splitNote('The feedback form') : 'No feedback form rows for this outlet yet.'} />
        <section className={`${PANEL} p-5`}>
          <h4 className={`${SERIF} text-2xl font-bold text-[var(--ink)]`}>Rating</h4>
          <p className="text-xs text-[var(--ink-soft)]">Target: above {targets.google_rating_bar ?? '—'} on Google, above {targets.zomato_rating_bar ?? '—'} on Zomato.</p>
          {([['Google', google, targets.google_rating_bar, 'No Google rating rows for this outlet.'], ['Zomato', zomato, targets.zomato_rating_bar, 'Send a BrandHealth tab with a Zomato channel rating for this outlet.']] as const).map(([name, value, bar, gap]) => (
            <div key={name} className="mt-3 rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--ink)]">{name}</span>
                <span className="flex items-center gap-3">
                  <span className={`${SERIF} text-3xl font-bold tabular-nums text-[var(--ink)]`}>{value === null ? '—' : `${value.toFixed(2)} ★`}</span>
                  <Status met={value === null ? null : value > bar} text={value === null ? 'No data' : value > bar ? 'Achieved' : 'Below'} />
                </span>
              </div>
              {value === null && <p className="mt-1 text-[11px] text-[var(--ink-soft)]">{gap}</p>}
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
