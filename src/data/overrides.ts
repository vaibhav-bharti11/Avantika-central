/**
 * Hand-edited finance figures, laid over the sheet in this browser only. Nothing here writes to the
 * sheet or the database: clearing the edits brings back exactly what was read.
 *
 * An edit is a total for one outlet over a date range. It is spread across that range's daily rows in
 * the shape the sheet already had, so charts, shorter ranges and ratios all follow from it.
 */
import type { FinanceDay, SheetRow } from './sheet'

export const FIELDS = ['netSales', 'totalSales', 'orders', 'covers', 'tax', 'discount'] as const
export type Field = (typeof FIELDS)[number]

export interface Edit {
  outletId: string
  from: string
  to: string
  values: Partial<Record<Field, number>>
  channels?: Record<string, number>
  tenders?: Record<string, number>
}

export interface Overrides {
  edits: Edit[]
  /** Monthly net sales target, keyed `outletId|YYYY-MM`. */
  targets: Record<string, number>
}

export const NONE: Overrides = { edits: [], targets: {} }
export const isActive = (o: Overrides) => o.edits.length > 0 || Object.keys(o.targets).length > 0

/** Splits a total in proportion to the weights, in whole units of `step`, adding up exactly. */
export function spread(total: number, weights: number[], step = 0.01): number[] {
  const sum = weights.reduce((t, w) => t + Math.abs(w), 0)
  const units = Math.round(total / step)
  const exact = weights.map((w) => (units * (sum ? Math.abs(w) : 1)) / (sum || weights.length))
  const out = exact.map(Math.floor)
  const left = units - out.reduce((t, v) => t + v, 0)
  exact
    .map((v, i) => [v - out[i], i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, left)
    .forEach(([, i]) => out[i]++)
  return out.map((v) => Math.round(v * step * 100) / 100)
}

export const channelLabel = (r: SheetRow) => (r.channel_metric ?? '').replace(/ Orders$/, '').replace(/ Other$/, '')
export const tenderLabel = (r: SheetRow) => ((r.payment_label ?? '').startsWith('Other') ? 'Other / aggregator / custom' : r.payment_label)
const isOrderRow = (r: SheetRow) => r.unit === 'orders' || / Orders$/.test(r.channel_metric ?? '')

/** Rescales a split table: an edited label takes its new total, every other follows total sales. */
function applySplit(
  rows: SheetRow[],
  e: Edit,
  factor: number,
  wanted: Record<string, number>,
  col: string,
  labelOf: (r: SheetRow) => string,
  isAmount: (r: SheetRow) => boolean,
  blank: (label: string) => SheetRow,
): SheetRow[] {
  const inScope = (r: SheetRow) => r.outlet_id === e.outletId && r.business_date >= e.from && r.business_date <= e.to && isAmount(r)
  const out = rows.map((r) => (inScope(r) && !(labelOf(r) in wanted) && factor !== 1 ? { ...r, [col]: String(Math.round(Number(r[col]) * factor * 100) / 100) } : r))
  for (const [label, total] of Object.entries(wanted)) {
    const at = out.flatMap((r, i) => (inScope(r) && labelOf(r) === label ? [i] : []))
    if (!at.length) {
      out.push({ ...blank(label), outlet_id: e.outletId, business_date: e.to, [col]: String(total) })
      continue
    }
    spread(total, at.map((i) => Number(out[i][col]) || 0)).forEach((v, n) => (out[at[n]] = { ...out[at[n]], [col]: String(v) }))
  }
  return out
}

/**
 * What follows from a typed gross or net figure: every field left alone moves in the same proportion,
 * so tax rate, discount share, APC and average order stay as they were. A typed field is never moved.
 */
function derive(rows: FinanceDay[], typed: Edit['values']): Edit['values'] {
  const lead = typed.totalSales !== undefined ? 'totalSales' : 'netSales'
  const to = typed[lead]
  if (to === undefined) return {}
  const sum = (f: Field) => rows.reduce((t, x) => t + (x[f] ?? 0), 0)
  // Nothing sold in the range yet, so there is no proportion to keep: gross and net start out equal.
  if (sum(lead) <= 0) return { netSales: to, totalSales: to }
  const factor = to / sum(lead)
  const out: Edit['values'] = {}
  for (const f of FIELDS)
    if (sum(f) > 0) out[f] = f === 'orders' || f === 'covers' ? Math.round(sum(f) * factor) : Math.round(sum(f) * factor * 100) / 100
  return out
}

export function applyOverrides(days: FinanceDay[], channels: SheetRow[], tenders: SheetRow[], o: Overrides) {
  if (!o.edits.length) return { days, channels, tenders }
  let d = days.map((x) => ({ ...x }))
  let c = channels
  let t = tenders
  for (const e of o.edits) {
    // Before the sheet has loaded there is nothing to lay the edit over.
    if (!days.length) break
    let rows = d.filter((x) => x.outletId === e.outletId && x.date >= e.from && x.date <= e.to)
    if (!rows.length) {
      const row: FinanceDay = { outletId: e.outletId, date: e.to, netSales: 0, totalSales: 0, orders: 0, tax: 0, discount: 0, recordedExpenses: 0, partial: false, covers: null }
      d.push(row)
      rows = [row]
    }
    const before = rows.reduce((s, x) => s + x.totalSales, 0)
    const values = { ...derive(rows, e.values), ...e.values }
    for (const f of FIELDS) {
      const v = values[f]
      if (v === undefined) continue
      // A field the sheet holds nothing for takes the shape of net sales, as do typed covers, so that
      // every day with sales gets guests. Worked-out covers stay on the days that already had them.
      const own = rows.map((x) => x[f] ?? 0)
      const weights = (f !== 'covers' || e.values.covers === undefined) && own.some((n) => n) ? own : rows.map((x) => x.netSales)
      spread(v, weights, f === 'orders' || f === 'covers' ? 1 : 0.01).forEach((n, i) => (rows[i][f] = n))
    }
    const after = rows.reduce((s, x) => s + x.totalSales, 0)
    const factor = before > 0 ? after / before : 1
    c = applySplit(c, e, factor, e.channels ?? {}, 'value', channelLabel, (r) => !isOrderRow(r), (label) => ({ channel_metric: label, unit: 'INR' }))
    t = applySplit(t, e, factor, e.tenders ?? {}, 'sales_amount', tenderLabel, () => true, (label) => ({ payment_label: label }))
  }
  d = d.sort((a, b) => a.date.localeCompare(b.date) || a.outletId.localeCompare(b.outletId))
  return { days: d, channels: c, tenders: t }
}

/** Adds an edit on top. Edits replay in order, so what the preview showed is what the dashboard shows. */
export const addEdit = (o: Overrides, e: Edit): Overrides => ({ ...o, edits: [...o.edits, e] })

/** Edited targets as sheet rows, stamped so they outrank every saved one. */
export const targetRows = (o: Overrides): SheetRow[] =>
  Object.entries(o.targets).map(([k, v]) => {
    const [outlet_id, month] = k.split('|')
    return { outlet_id, month, target_net_sales: String(v), set_at: '9999' }
  })
