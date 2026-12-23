import { businessDate, channelOf, costPerLead, countBy, forOutlet, inr, isDate, pipeline, shortDate, stages , numbersCollected } from '../../data/feeds'
import { useFeeds } from '../../hooks/useFeeds'
import { useCentralNumbers } from '../../hooks/useCentralNumbers'
import { Card, Empty, Stat, Stats, Table, feedGap } from '../ui'
import { Bars, Donut } from '../visuals'

const OPEN = /^(new|contacted|followup|future follow up)?$/i

/** The catering wing's desk: enquiries from first call to booking. */
export function CateringTab() {
  const feeds = useFeeds()
  const today = businessDate()
  const month = today.slice(0, 7)
  const leads = forOutlet(feeds.leads.rows, 'embassyC')
  // Customer info collected comes from the walk-in app first, the same source the outlet header uses;
  // the leads sheet only answers where the app has no figure, and it says so by showing a dash.
  const central = useCentralNumbers(`${month}-01`, today)
  const gap = feedGap(feeds.leads) ?? (leads.length ? undefined : 'No catering enquiries in the leads sheet yet.')
  const booked = leads.filter((r) => /^booked$/i.test((r.stage ?? '').trim())).length
  const open = leads.filter((r) => OPEN.test((r.stage ?? '').trim()))
  const age = (r: Record<string, string>) => (isDate(r.stage_updated_on) ? Math.round((Date.parse(today) - Date.parse(r.stage_updated_on)) / 864e5) : null)
  const stale = open.map((r) => ({ r, days: age(r) })).filter((x) => x.days !== null && x.days > 3).sort((a, b) => b.days! - a.days!).slice(0, 8)
  const upcoming = pipeline(leads.filter((r) => !/^not interested$/i.test((r.stage ?? '').trim())), today).flatMap((w) => w.rows).slice(0, 8)

  return (
    <div className="space-y-6">
      <Stats>
        <Stat v={gap ? '—' : String(leads.filter((r) => (r.date ?? '').startsWith(month)).length)} l="Enquiries this month" />
        <Stat v={central['embassyC'] !== undefined ? String(central['embassyC']) : gap ? '—' : String(numbersCollected(feeds.leads.rows, `${month}-01`, today, 'embassyC'))} l="Customer info collected this month" />
        <Stat v={gap ? '—' : String(open.length)} l="Open enquiries" />
        <Stat v={gap ? '—' : `${Math.round((100 * booked) / leads.length)}%`} l="Booked, of all enquiries" />
        <Stat v={inr(costPerLead(feeds.spend.rows, feeds.leads.rows, month, 'embassyC'))} l="Cost per lead" />
      </Stats>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Enquiry pipeline" source="leads" sub="By stage, with average days in that stage." empty={gap}>
          <Bars rows={stages(leads, today).map((s) => ({ label: s.label, value: s.count, note: s.avgDays === null ? undefined : `${s.avgDays.toFixed(0)} days` }))} />
        </Card>
        <Card title="Where enquiries come from" source="leads" sub="All enquiries by channel." empty={gap}>
          <Donut label="enquiries" slices={countBy(leads, (r) => channelOf(r.source)).map((r) => ({ label: r.label, value: r.count }))} />
        </Card>
        <Card title="Upcoming event dates" source="leads" sub="Next dates asked for, soonest first." empty={gap}>
          {upcoming.length ? <Table head={['Date', 'Name', 'Nature', 'Stage']} rows={upcoming.map((r) => [shortDate(r.event_date), r.name || '—', r.nature || '—', r.stage || '—'])} /> : <Empty>No enquiry has an event_date from today onward.</Empty>}
        </Card>
        <Card title="Follow up now" source="leads" sub="Open enquiries unchanged for more than 3 days." empty={gap}>
          {stale.length ? <Table head={['Name', 'Stage', 'Days']} rows={stale.map((x) => [x.r.name || '—', x.r.stage || '—', x.days])} /> : <Empty>Nothing is waiting.</Empty>}
        </Card>
      </div>
    </div>
  )
}
