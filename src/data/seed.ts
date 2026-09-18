/* ════════════════════ DATA MODEL (demo crunch) ════════════════════ */

export type Direction = 'up' | 'down'
export type AlertTag = 'leak' | 'watch' | 'win'
export type MixColor = 'sage' | 'crim' | ''

export interface Kpi {
  v: string
  l: string
  d: string
  dir: Direction
  insight?: string
}

export interface BizAlert {
  t: string
  d: string
  tag: AlertTag
  biz?: string
}

export type MixRow = [label: string, pct: number, color: MixColor]

export interface Business {
  name: string
  type: string
  city: string
  health: number
  alerts: number
  revToday: number
  revMTD: number
  targetMTD: number
  kpis: Kpi[]
  mix: MixRow[]
  alertsList: BizAlert[]
  spark: number[]
}

export interface GroupSummary {
  name: string
  health: number
  revToday: number
  revMTD: number
  targetMTD: number
  alerts: number
}

export type BizKey = 'basque' | 'kampai' | 'embassyR' | 'embassyC'

export interface BizData {
  group: GroupSummary
  basque: Business
  kampai: Business
  embassyR: Business
  embassyC: Business
}

export const fmtL = (v: number): string =>
  v >= 100000 ? '₹' + (v / 100000).toFixed(1) + 'L' : '₹' + (v / 1000).toFixed(0) + 'K'

export const BIZ: BizData = {
  group: {
    name: 'Group', health: 81,
    revToday: 412000, revMTD: 4870000, targetMTD: 5400000,
    alerts: 4,
  },
  basque: {
    name: 'Basque', type: 'Restaurant · Venue · Bar', city: 'Dehradun · est. 1924',
    health: 84, alerts: 1, revToday: 168000, revMTD: 1980000, targetMTD: 2100000,
    kpis: [
      { v: '318', l: 'Covers today', d: '+9% vs last Fri', dir: 'up', insight: 'On pace for ~340 by close · best Friday MTD' },
      { v: '₹528', l: 'Avg per cover', d: '+₹31 MoM', dir: 'up', insight: '₹48 above Dehradun segment avg · protect with upsell' },
      { v: '34%', l: 'Aggregator share', d: 'Goal ≤ 30%', dir: 'down', insight: '4pt rise in 3 wks · each pt = ₹16.8K/mo in commissions' },
      { v: '11.4 min', l: 'Avg prep time', d: 'Within 12-min SLA', dir: 'up', insight: '2.6 min headroom · late-night rush stays compliant' },
      { v: '7', l: 'Cancelled orders (locked log)', d: '2 flagged for review', dir: 'down', insight: 'Flagged items = ₹2.1K variance · pilferage audit due' },
      { v: '1,240', l: 'Loyalty members', d: '+86 this week', dir: 'up', insight: 'Repeat rate 34% · each member worth ₹9.4K lifetime' },
    ],
    mix: [['Dine-in', 46, 'sage'], ['Events & venue', 28, ''], ['Bar', 14, ''], ['Aggregators', 12, 'crim']],
    alertsList: [
      { t: 'Aggregator share crept to 34%', d: 'Up 4 pts in 3 weeks — commission bleed ≈ ₹67K/month. Push in-house digital menu QR + loyalty incentive at tables.', tag: 'leak' },
      { t: 'Arabian Night follow-up window open', d: '412 attendee numbers captured 13 Jun — WhatsApp re-engagement flow should fire within 72 hrs.', tag: 'watch' },
      { t: 'Sushi launch (20 Jun) pacing well', d: 'Reservation pre-fill at 64% — best soft-launch signal this quarter.', tag: 'win' },
    ],
    spark: [42, 55, 48, 61, 58, 72, 66, 78, 70, 84, 79, 92],
  },
  kampai: {
    name: 'Kampai', type: 'Experiential Dining', city: 'Instagram-led · no website yet',
    health: 71, alerts: 1, revToday: 74000, revMTD: 910000, targetMTD: 1000000,
    kpis: [
      { v: '92%', l: 'Weekend reservation fill', d: 'Fri–Sun avg', dir: 'up', insight: '~6 covers/day unsold · 8% untapped at ₹612 APC = ₹1.1L/mo' },
      { v: '58%', l: 'Weekday fill', d: 'Tue–Thu soft', dir: 'down', insight: 'Gap costs ≈ ₹2.8L/mo · omakase set-menu offer can close 15pts' },
      { v: '₹612', l: 'Avg per cover', d: 'Highest in group', dir: 'up', insight: '22% above group avg · protect — no discounting' },
      { v: '+1,142', l: 'IG followers (30d)', d: 'Reels driving 78%', dir: 'up', insight: '3.2% profile→DM rate · top 10% for F&B in segment' },
      { v: '214', l: 'GBP calls + directions (30d)', d: '+18% MoM', dir: 'up', insight: 'Each direction req ≈ 0.4 walk-in · 85 new guests estimated' },
      { v: '4.5★', l: 'Google rating', d: '31 new reviews MTD', dir: 'up', insight: 'Trending +0.1 MoM · highest in group · momentum is fragile' },
    ],
    mix: [['Weekend dine-in', 55, 'sage'], ['Weekday dine-in', 26, ''], ['Bar & events', 19, '']],
    alertsList: [
      { t: 'No website = SEO ceiling', d: 'All discovery rides on IG + GBP. A single-page site unlocks search demand "japanese restaurant dehradun" (~1.9K/mo). Flagged in commercials — owner aware.', tag: 'watch' },
      { t: 'Weekday fill below 60%', d: 'Tue–Thu is the leak. Recommend weekday omakase/set-menu offer pushed via WhatsApp list.', tag: 'leak' },
    ],
    spark: [35, 38, 52, 44, 49, 40, 58, 46, 62, 50, 68, 55],
  },
  embassyR: {
    name: 'Embassy Restaurant', type: 'Heritage Dining', city: 'Delhi NCR',
    health: 77, alerts: 1, revToday: 96000, revMTD: 1130000, targetMTD: 1250000,
    kpis: [
      { v: '241', l: 'Covers today', d: 'Flat WoW', dir: 'down', insight: 'Dinner soft · lunch +6% · push evening reservation prompts' },
      { v: '₹467', l: 'Avg per cover', d: '+₹12 MoM', dir: 'up', insight: '₹33 below ₹500 target · starter upsell = closes the gap' },
      { v: '1.9x', l: 'Table turn (dinner)', d: 'Target 2.2x', dir: 'down', insight: '16 min behind target · ≈ ₹18K/day in recoverable covers' },
      { v: '4.3★', l: 'Google rating', d: '3 sub-4★ this week', dir: 'down', insight: 'All cite weekend service speed · extend smart review routing now' },
      { v: '29%', l: 'Food cost', d: 'Within 32% guardrail', dir: 'up', insight: '₹3pt buffer = ₹11K/day · room to run a hero dish special' },
      { v: '₹38K', l: 'Daily breakeven', d: 'Cleared every day MTD', dir: 'up', insight: '12-day clear streak · fixed-cost discipline is holding' },
    ],
    mix: [['Dinner', 52, 'sage'], ['Lunch', 31, ''], ['Delivery', 17, '']],
    alertsList: [
      { t: 'Three sub-4★ reviews in 7 days', d: 'All mention service speed on weekends. Smart review routing live for Catering — extend the same /feedback interception here.', tag: 'leak' },
      { t: 'Dinner table turn at 1.9x vs 2.2x target', d: 'Avg occupancy 96 min. Menu engineering + course pacing review recommended.', tag: 'watch' },
    ],
    spark: [58, 54, 60, 57, 52, 55, 49, 53, 50, 56, 48, 52],
  },
  embassyC: {
    name: 'Embassy Catering', type: 'Luxury Catering · est. 1948', city: 'Delhi NCR + Dehradun',
    health: 88, alerts: 1, revToday: 74000, revMTD: 850000, targetMTD: 1050000,
    kpis: [
      { v: '63', l: 'Qualified leads MTD', d: 'Pace: 104 vs 100–120 target', dir: 'up', insight: '14 Dehradun-origin leads at ₹1,060 CPL — half the Delhi rate' },
      { v: '₹2,140', l: 'Cost per qualified lead', d: 'Under ₹2.5K ceiling', dir: 'up', insight: '₹360 below ceiling · reinvest headroom into Dehradun cluster' },
      { v: '₹86L', l: 'Pipeline value', d: '18 active deals', dir: 'up', insight: 'Avg deal ₹4.8L · 2 stalled deals = ₹11.5L at risk right now' },
      { v: '22%', l: 'Lead → tasting conversion', d: '+5 pts after founder letter', dir: 'up', insight: 'Industry benchmark 17% · founder letter is a repeatable lever' },
      { v: '9 min', l: 'Avg lead response time', d: 'SLA 15 min', dir: 'up', insight: '40% faster than SLA · sub-10-min response = +9% close rate' },
      { v: '₹14.2L', l: 'Advances collected MTD', d: '4 events confirmed', dir: 'up', insight: 'Jul–Aug calendar 62% filled · Sep season window opens in 3 wks' },
    ],
    mix: [['Weddings', 44, 'sage'], ['Corporate', 31, ''], ['Private parties', 18, ''], ['Diplomatic', 7, '']],
    alertsList: [
      { t: '2 deals stalled at proposal stage > 10 days', d: 'Combined value ₹11.5L. Both sent before pricing revision — re-engage with tasting invitation, not a discount.', tag: 'leak' },
      { t: 'Dehradun keyword cluster ranking #1–3', d: 'The unguarded market call is paying off — 14 of 63 leads are Dehradun-origin at half the CPL.', tag: 'win' },
      { t: 'Campaign launch 10 Aug locked', d: 'Creative pipeline on schedule. CRM go-live ~10 Sep; Sheets workflow holding until then.', tag: 'watch' },
    ],
    spark: [12, 18, 15, 24, 28, 22, 34, 30, 42, 38, 52, 63],
  },
}

export const GROUP_ALERTS: BizAlert[] = [
  { biz: 'Basque', t: 'Aggregator commission bleed ≈ ₹67K/mo', d: 'Share at 34% and climbing. The in-house digital menu + loyalty push is the direct counter — this is the single largest recoverable leak in the group.', tag: 'leak' },
  { biz: 'Embassy Restaurant', t: 'Service-speed reviews dragging rating', d: '4.3★ and slipping on weekends. Extend Catering’s smart review routing to the restaurant this week.', tag: 'leak' },
  { biz: 'Kampai', t: 'Weekday fill at 58%', d: 'Tue–Thu underutilisation is the quiet revenue gap — roughly ₹2.8L/month at current APC.', tag: 'leak' },
  { biz: 'Embassy Catering', t: '₹11.5L pipeline stalled at proposal', d: 'Two deals idle >10 days. Re-engagement sequence queued.', tag: 'watch' },
  { biz: 'Group', t: 'Attendance 94.2% · payroll variance nil', d: 'Geo-attendance clean across 4 outlets. 3 overtime anomalies at Basque kitchen auto-flagged, resolved.', tag: 'win' },
  { biz: 'Group', t: 'Inventory variance 1.6% (guardrail 2%)', d: 'Wastage trending down at Embassy Restaurant after par-level reset. Basque bar variance worth one spot-audit.', tag: 'win' },
]

/* God-view static blocks (verbatim from prototype groupView) */
export const GROUP_CONTRIB: MixRow[] = [
  ['Basque', 41, 'sage'],
  ['Embassy Restaurant', 23, ''],
  ['Kampai', 19, ''],
  ['Embassy Catering', 17, ''],
]
