import type { CompanyId, DateRangePreset } from '../data/types'
import { periodFor } from '../data/sheet'
import { useLeadsPipeline } from '../hooks/useLeadsPipeline'
import { Phase2Lock } from './ui'

const CARD = 'rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5'

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)

function Tile({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-soft)] px-4 py-3">
      <div className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">{value}</div>
      <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">{label}</div>
      {note && <div className="mt-1 text-[10px] text-[var(--ink-soft)]">{note}</div>}
    </div>
  )
}

/**
 * Lead pipeline for the outlet whose leads live in the "boss matrix" workbook.
 * Every figure is a count from the sheet, read live through /api/leads.
 */
export function LeadsPipeline({ companyId, preset, start: startProp, end: endProp }: { companyId: CompanyId; preset: DateRangePreset; start?: string; end?: string }) {
  // The workspace's own boundaries win: a custom range must not be silently replaced by This Month.
  const period = periodFor(preset)
  const start = startProp ?? period.start
  const end = endProp ?? period.end
  const { data, loading, error } = useLeadsPipeline(start, end)

  if (companyId !== 'basque')
    return (
      <section className={CARD}>
        <div className="min-h-[150px]"><Phase2Lock /></div>
      </section>
    )

  if (loading && !data) return <p className={`${CARD} text-sm text-[var(--ink-soft)]`}>Reading the lead workbook…</p>
  if (!data)
    return (
      <p className={`${CARD} text-sm text-[var(--ink-soft)]`}>
        The lead workbook could not be read{error ? `: ${error}` : ''}. Nothing is shown rather than a made-up pipeline.
      </p>
    )

  const maxNature = Math.max(1, ...data.byNature.map((n) => n.count))
  const funnelTop = Math.max(1, ...data.funnel.map((f) => f.count))
  const stamped = data.generatedAt
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(data.generatedAt))
    : null

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Lead pipeline</h3>
            <p className="text-xs text-[var(--ink-soft)]">
              Read live from the lead workbook (Basque), {data.range.from} to {data.range.to}. Enquiry counts, the stages the team
              records, and what converted. Counts only: guest names, phone numbers and email addresses stay in the sheet.
            </p>
          </div>
          <span className="rounded-full border border-[var(--line)] px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--ink-faint)]">
            {stamped ? `Read ${stamped} IST` : 'Live'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile value={String(data.totals.leads)} label="Leads in range" note={`${data.totals.allTime} in the workbook altogether`} />
          <Tile
            value={pct(data.conversion.total ? data.conversion.contacted / data.conversion.total : null)}
            label="Contact attempted"
            note={`${data.conversion.contacted} of ${data.conversion.total}`}
          />
          <Tile
            value={String(data.funnel.find((f) => f.key === 'interested')?.count ?? 0)}
            label="Interested"
            note="Lead quality or intent says interested, converted included"
          />
          <Tile
            value={`${data.conversion.converted} · ${pct(data.conversion.rate)}`}
            label="Converted"
            note={`of ${data.conversion.total} leads in range`}
          />
        </div>
      </section>

      <section className={CARD}>
        <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Volume by nature</h3>
        <p className="text-xs text-[var(--ink-soft)]">Leads per enquiry type, by the date the enquiry came in.</p>
        <div className="mt-4 space-y-2">
          {data.byNature.map((n) => (
            <div key={n.key} className="flex items-center gap-3 text-xs">
              <span className="w-36 shrink-0 text-[var(--ink-soft)]">{n.label}</span>
              <div className="h-3 flex-1 rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-3 rounded-full"
                  style={{ width: `${Math.round((100 * n.count) / maxNature)}%`, background: 'var(--gold)', opacity: 0.8 }}
                />
              </div>
              <span className="w-8 shrink-0 text-right font-medium text-[var(--ink)]">{n.count}</span>
            </div>
          ))}
        </div>
        {data.byDay.length > 0 && (
          <p className="mt-3 text-[11px] text-[var(--ink-faint)]">
            {data.byDay.length} day{data.byDay.length === 1 ? '' : 's'} with enquiries, busiest{' '}
            {data.byDay.reduce((a, b) => (b.count > a.count ? b : a)).date} with{' '}
            {data.byDay.reduce((a, b) => (b.count > a.count ? b : a)).count}.
          </p>
        )}
      </section>

      <section className={CARD}>
        <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Pipeline by stage</h3>
        <p className="text-xs text-[var(--ink-soft)]">
          Each lead sits at the furthest stage the sheet records for it. "Contact attempted" is every lead the team has touched;
          "Reached the guest" excludes the ones who never picked up.
        </p>
        <div className="mt-4 space-y-2">
          {data.funnel.map((step) => (
            <div key={step.key} className="flex items-center gap-3 text-xs">
              <span className="w-40 shrink-0 text-[var(--ink-soft)]">{step.label}</span>
              <div className="h-4 flex-1 rounded-full bg-[var(--bg-soft)]">
                <div
                  className="h-4 rounded-full"
                  style={{ width: `${Math.round((100 * step.count) / funnelTop)}%`, background: 'var(--ink)', opacity: 0.75 }}
                />
              </div>
              <span className="w-10 shrink-0 text-right font-medium text-[var(--ink)]">{step.count}</span>
              <span className="w-24 shrink-0 text-right text-[10px] text-[var(--ink-faint)]">
                {step.drop === null ? '—' : step.drop > 0 ? `−${step.drop} dropped` : 'no drop'}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-[var(--ink-soft)] lg:grid-cols-4">
          {data.stages
            .filter((s) => s.key !== 'not_contacted')
            .map((s) => (
              <div key={s.key} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                <span className="font-semibold text-[var(--ink)]">{s.count}</span> {s.label.toLowerCase()}
              </div>
            ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={CARD}>
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Conversion</h3>
          <p className="text-xs text-[var(--ink-soft)]">
            A lead counts as converted only when the sheet says so: intent "Converted", or a follow-up note that starts with
            converted, reserved, booked or confirmed.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Tile value={`${data.conversion.converted} of ${data.conversion.total}`} label="Converted / leads in range" note={pct(data.conversion.rate)} />
            <Tile
              value={`${data.conversion.converted} of ${data.conversion.contacted}`}
              label="Converted / leads worked"
              note={pct(data.conversion.contactedRate)}
            />
          </div>
          {data.conversion.total === 0 && (
            <p className="mt-3 text-[11px] text-[var(--ink-faint)]">No enquiries carry a date in this range, so no rate is shown.</p>
          )}
        </section>

        <section className={CARD}>
          <h3 className="font-['Cormorant_Garamond'] text-2xl font-bold text-[var(--ink)]">Waiting on a follow-up</h3>
          <p className="text-xs text-[var(--ink-soft)]">Open leads whose next follow-up date has already passed.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Tile
              value={String(data.overdue.count)}
              label="Overdue follow-ups"
              note={
                data.overdue.oldestDate
                  ? `Oldest ${data.overdue.oldestDate}${data.overdue.daysOverdue !== null ? ` (${data.overdue.daysOverdue} days)` : ''}`
                  : 'Nothing overdue'
              }
            />
            <Tile
              value={String(data.overdue.openWithoutFollowUpDate + data.overdue.openWithUnreadableFollowUp)}
              label="Open, no usable follow-up date"
              note={`${data.overdue.openWithoutFollowUpDate} blank, ${data.overdue.openWithUnreadableFollowUp} written as a note`}
            />
          </div>
        </section>
      </div>

      <section className={CARD}>
        <details>
          <summary className="cursor-pointer text-xs font-medium text-[var(--ink)]">
            Every value the team typed, and the stage it maps to ({data.rawValues.length})
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr>
                  {['Column', 'Value', 'Count', 'Shown as'].map((h) => (
                    <th key={h} className="border-b border-[var(--line)] px-3 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rawValues.map((r) => (
                  <tr key={`${r.field}-${r.value}`}>
                    <td className="px-3 py-1.5 text-[var(--ink-soft)]">{r.field}</td>
                    <td className="px-3 py-1.5">{r.value}</td>
                    <td className="px-3 py-1.5">{r.count}</td>
                    <td className="px-3 py-1.5 text-[var(--ink-soft)]">{r.stage.replace(/_/g, ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        {data.issues.length > 0 && (
          <ul className="mt-4 space-y-1 text-[11px] text-[var(--ink-faint)]">
            {data.issues.map((i) => (
              <li key={i}>· {i}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
