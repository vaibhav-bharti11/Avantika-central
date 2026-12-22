import { CHANNELS, OUTLET_LIST, WALLET, channelOf, costPerLead, countBy, forOutlet, inr, outletLabel, pipeline, prevMonth, shortDate, spendByCategory, spendTotal, stages } from '../../data/feeds'
import { summarize } from '../../data/sheet'
import { useSheet } from '../../context/SheetContext'
import { MARKETING_SPEND_PCT, spendAgainstSales } from '../../data/marketing'
import { Card, Empty, NoData, Stat, Table, feedGap } from '../ui'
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
  // Section 8. Spend is the MarketingSpend feed; sales to date are the same net sales the rest of the
  // dashboard reads. Both must be present before a percentage means anything.
  const { days } = useSheet()
  const till = OUTLET_LIST.find((o) => o.key === outlet)?.financeId
  const netToDate = till ? summarize(days, till, { start: range.start, end: range.end, prevStart: range.start, prevEnd: range.end }, today).netSales : null
  const spendMonth = spendTotal(spend, month, outlet)
  const bar = spendAgainstSales(spendMonth, netToDate)

  return (
    <>
      <Card title={`Spend against ${MARKETING_SPEND_PCT}% of sales`} sub={`Marketing spend as a share of net sales to date, ${range.when}. The bar marks the ${MARKETING_SPEND_PCT}% line.`}>
        {bar ? (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-['Cormorant_Garamond'] text-3xl font-bold tabular-nums text-[var(--ink)]">{bar.pct.toFixed(1)}%</p>
              <p className="text-[11px] text-[var(--ink-soft)]">
                {inr(bar.spend)} spent against {inr(bar.netSales)} of net sales. {MARKETING_SPEND_PCT}% is {inr(bar.at)}.
              </p>
            </div>
            <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-[var(--bg-soft)]">
              <div className="h-3 rounded-full" style={{ width: `${Math.min(100, (100 * bar.pct) / (MARKETING_SPEND_PCT * 2))}%`, background: bar.crossed ? 'var(--crimson)' : 'var(--gold)' }} />
              <span aria-hidden className="absolute inset-y-0 w-px bg-[var(--ink)]" style={{ left: '50%' }} />
            </div>
            <p className="mt-2 text-[11px] text-[var(--ink-soft)]">
              {bar.crossed ? `Spend is over the ${MARKETING_SPEND_PCT}% line by ${inr(bar.spend - bar.at)}.` : `${inr(bar.at - bar.spend)} of headroom before the ${MARKETING_SPEND_PCT}% line.`}
            </p>
          </div>
        ) : (
          <NoData>
            No marketing spend is recorded yet, so there is no percentage to show. The {MARKETING_SPEND_PCT}% line and
            this bar are in place: the bar appears the moment a spend figure enters the marketing spend feed, and
            nothing here treats a missing figure as zero spend.
          </NoData>
        )}
      </Card>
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

        <Card title="Cost per lead" source="leads" sub="Spend over leads, by channel. This month is to date." empty={spendGap ?? feedGap(feeds.leads)}>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Stat v={inr(costPerLead(spend, feeds.leads.rows, month, outlet))} l={current ? 'This month' : monthName} />
            <Stat v={inr(costPerLead(spend, feeds.leads.rows, last, outlet))} l="Month before" />
          </div>
          <Bars rows={CHANNELS.map((c) => ({ label: c === 'Other' ? 'Other (incl. walk-in)' : c, value: costPerLead(spend, feeds.leads.rows, month, outlet, c), before: costPerLead(spend, feeds.leads.rows, last, outlet, c) }))} format={inr} />
        </Card>

        <Card title="Stages of lead" source="leads" sub="All leads by stage, with average days in that stage." empty={leadsGap}>
          <Bars rows={stages(leads, today).map((s) => ({ label: s.label, value: s.count, note: s.avgDays === null ? undefined : `${s.avgDays.toFixed(0)} days` }))} />
        </Card>

        <Card title="Nature of lead" source="leads" sub="Enquiry types as the lead sheet tags them." empty={leadsGap}>
          <Donut label="leads" slices={countBy(leads, (r) => (r.nature || '').trim() || 'Not tagged').map((r) => ({ label: r.label, value: r.count }))} />
          <p className="mt-3 text-[10px] text-[var(--ink-faint)]">Channels in these leads: {countBy(leads, (r) => channelOf(r.source)).map((r) => `${r.label} ${r.count}`).join(', ')}.</p>
        </Card>
      </div>

      <Card title="Pipeline" source="leads" sub="Leads whose event or visit date is still ahead, by week." empty={leadsGap}>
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
