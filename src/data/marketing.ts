/**
 * Section 8: marketing spend against sales to date, with the bar marking the 3% line.
 *
 * There is no spend figure yet and none is coming imminently, so the card shows its No data state. The
 * arithmetic lives here, in one place, so the day a spend figure enters the MarketingSpend feed the bar
 * appears with no other change.
 */
export const MARKETING_SPEND_PCT = 3

export interface SpendAgainstSales {
  spend: number
  netSales: number
  /** Spend as a share of net sales to date. */
  pct: number
  /** The amount of spend that would be exactly 3% of sales to date. */
  at: number
  crossed: boolean
}

/** Null when either figure is missing, or sales are zero: a share of nothing is not a share. */
export function spendAgainstSales(spend: number | null, netSales: number | null): SpendAgainstSales | null {
  if (spend === null || netSales === null) return null
  if (!Number.isFinite(spend) || !Number.isFinite(netSales) || spend < 0 || netSales <= 0) return null
  const pct = (100 * spend) / netSales
  return { spend, netSales, pct, at: (MARKETING_SPEND_PCT * netSales) / 100, crossed: pct >= MARKETING_SPEND_PCT }
}
