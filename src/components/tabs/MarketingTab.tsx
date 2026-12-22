import { CHANNELS, WALLET, channelOf, costPerLead, countBy, forOutlet, inr, outletLabel, pipeline, prevMonth, shortDate, spendByCategory, spendTotal, stages } from '../../data/feeds'
import { Card, Empty, Stat, Table, feedGap } from '../ui'
import { Bars, Donut } from '../visuals'
import type { TabProps } from './GroupTab'


export function MarketingTab({ feeds, outlet, today, range }: TabProps) {
  // Spend is recorded by month, so it follows the month the chosen dates end in.
  const month = range.end.slice(0, 7)
  const current = month === today.slice(0, 7)
  const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
  const last = prevMonth(month)
  const spend = feeds.spend.rows
  const leads = forOutlet(feeds.leads.rows, outlet)
  const spendGap = feedGap(feeds.spend)
  const leadsGap = feedGap(feeds.leads) ?? (leads.length ? undefined : 'No leads in the sheet for this outlet.')
  const weeks = pipeline(leads, today)

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={current ? 'Spend this month' : `Spend in ${monthName}`} sub="All marketing expense by category. The faint bar is the month before." empty={spendGap}>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat v={inr(spendTotal(spend, month, outlet))} l={current ? 'This month' : monthName} />
            <Stat v={inr(spendTotal(spend, last, outlet))} l="Month before" />
          </div>
          <Bars rows={spendByCategory(spend, month, outlet)} format={inr} />
          <p className="mt-3 text-[11px] text-[var(--ink-soft)]">
            {WALLET} by platform: {(['Meta', 'Google'] as const).map((c) => `${c} ${inr(forOutlet(spend, outlet).some((r) => r.month?.startsWith(month)) ? spendByCategory(spend.filter((r) => channelOf(r.channel) === c), month, outlet)[0].value : null)}`).join(', ')}.
          </p>
        </Card>

        <Card title="Cost per lead" sub="Spend over leads, by channel. This month is to date." empty={spendGap ?? feedGap(feeds.leads)}>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat v={inr(costPerLead(spend, feeds.leads.rows, month, outlet))} l={current ? 'This month' : monthName} />
            <Stat v={inr(costPerLead(spend, feeds.leads.rows, last, outlet))} l="Month before" />
          </div>
          <Bars rows={CHANNELS.map((c) => ({ label: c === 'Other' ? 'Other (incl. walk-in)' : c, value: costPerLead(spend, feeds.leads.rows, month, outlet, c), before: costPerLead(spend, feeds.leads.rows, last, outlet, c) }))} format={inr} />
        </Card>

        <Card title="Stages of lead" sub="All leads by stage, with average days in that stage." empty={leadsGap}>
          <Bars rows={stages(leads, today).map((s) => ({ label: s.label, value: s.count, note: s.avgDays === null ? undefined : `${s.avgDays.toFixed(0)} days` }))} />
        </Card>

        <Card title="Nature of lead" sub="Enquiry types as the lead sheet tags them." empty={leadsGap}>
          <Donut label="leads" slices={countBy(leads, (r) => (r.nature || '').trim() || 'Not tagged').map((r) => ({ label: r.label, value: r.count }))} />
          <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Channels in these leads: {countBy(leads, (r) => channelOf(r.source)).map((r) => `${r.label} ${r.count}`).join(', ')}.</p>
        </Card>
      </div>

      <Card title="Pipeline" sub="Leads whose event or visit date is still ahead, by week." empty={leadsGap}>
        {weeks.length ? (
          weeks.map((w) => (
            <div key={w.week} className="mb-4 last:mb-0">
              <p className="mb-1 text-xs font-semibold text-[var(--ink)]">Week of {shortDate(w.week)}</p>
              <Table head={['Date', 'Name', 'Outlet', 'Nature', 'Stage']} rows={w.rows.map((r) => [shortDate(r.event_date), r.name || '—', outletLabel(r.outlet_id), r.nature || '—', r.stage || '—'])} />
            </div>
          ))
        ) : (
          <Empty>No lead has an event_date from today onward.</Empty>
        )}
      </Card>
    </>
  )
}
