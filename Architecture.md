# AVANTIKA CENTRAL INTELLIGENCE HUB — MASTER ARCHITECTURE & BUILD PROMPT
**Prepared by Digital Byte Solutions · June 2026 · v1.0**

---

## THE THESIS

One owner. Four outlets. Two back-office systems. Today, knowing "how is my business doing" requires four phone calls, three WhatsApp groups, and a manager's mood. The Central Intelligence Hub replaces all of that with one screen that answers three questions in under ten seconds:

1. **How much money did we make today, and are we on pace?**
2. **What is leaking, ranked by rupee impact?**
3. **Where should my attention go this week?**

Everything else is drill-down. If a metric does not change a decision Avantika makes, it does not appear on the surface layer.

---

## DESIGN SYSTEM (LOCKED)

**PALETTE — LIGHT (DEFAULT)**
- Ivory Parchment `#FAF7F2` — canvas
- Warm Ink `#1C1814` — primary text
- Estate Gold `#C9A84C` — accent, health rings, highlights
- Heritage Crimson `#8B1A1A` — leaks, alerts only (never decorative)
- Sage `#6F8B6A` — positive deltas, wins
- Teak `#5C4633` — secondary text

**PALETTE — DARK (TOGGLE)**
- Warm Obsidian `#12100C` canvas, gold lifts to `#D6B65E`, crimson softens to `#D86B6B`. Never a cold blue-black — the group's brands are heritage warm; the dark mode must be candlelight, not server-room.

**TYPOGRAPHY**
- Display & numerals: **Cormorant Garamond** (500/600) — the literal brand face of both Embassy and Basque; numbers set in it read like a ledger from 1948.
- Body, labels, data: **Jost** (300–600) — the group's existing UI face.
- All labels: uppercase, letter-spaced 0.16–0.3em, 10–11px. Quiet labels, loud numbers.

**SIGNATURE ELEMENT**
The Constellation: four brand spheres orbiting a central God-View core, each wrapped in a gold health-score ring (0–100 composite). Crimson pulse dots carry alert counts. Dotted hairlines tether each business to the core. This is the screen Avantika opens every morning.

**PSYCHOLOGY RULES**
- Crimson is rationed: it appears only on genuine leaks, so it never loses meaning.
- Wins are shown (sage) — a dashboard that only nags gets ignored.
- The attention queue is ranked by ₹ impact, never chronologically. Money order = attention order.
- Surface layer carries ≤ 6 numbers per business. Depth lives one tap away.

---

## THE HEALTH SCORE (THE RING)

Each business gets a 0–100 composite, recomputed nightly:

| Component | Weight |
|---|---|
| Revenue vs target (MTD pace) | 30% |
| Gross-margin guardrails (food cost, commission share) | 20% |
| Demand signals (covers/leads/fill rate trend, 14-day) | 20% |
| Reputation (Google rating trajectory, review velocity) | 15% |
| Ops discipline (prep-time SLA, response SLA, variance, attendance) | 15% |

Ring color: ≥82 sage · 72–81 gold · <72 crimson. The score exists so Avantika can rank her four businesses at a glance without reading a single number.

---

## KPI ARCHITECTURE — WHAT TO DRAW FROM WHICH BUSINESS

### SPHERE 1 — BASQUE (Restaurant · Venue · Bar, Dehradun, est. 1924)
**Surface:** Revenue today · Health ring · Alert count
**Drill-down:**
- Revenue split: dine-in / events & venue / bar / aggregators
- Covers + average per cover (APC)
- **Aggregator share %** — the flagship metric. Goal ≤30%. Every point above is quantified as ₹ commission bleed/month
- Kitchen ops: avg prep time vs 12-min SLA, order acceptance time
- **Cancelled orders — non-editable log** (pilferage control), flagged items surfaced
- Loyalty: members, repeat rate, signups/week
- Zomato booking screenshots: uploaded vs expected (reconciliation gap = leak)
- Events pipeline: venue/wedding enquiries, conversion
**Sources:** POS, in-house digital menu backend, kitchen display timestamps, loyalty DB, Meta Ads API, Zomato partner exports

### SPHERE 2 — KAMPAI (Experiential dining, Instagram-led)
**Surface:** Revenue today · Health ring · Alert count
**Drill-down:**
- Weekend vs weekday reservation fill (the weekday gap is the leak — quantify it monthly)
- APC (highest in group — protect it)
- IG follower delta, reel reach, profile→DM conversion
- Google Business Profile: calls, direction requests, rating, review velocity
- Ads: spend, CPM, cost per reservation
- **Standing flag:** no website = SEO ceiling. Show estimated unclaimed search demand as a number, not an opinion
**Sources:** POS/reservation book, Meta Graph API (IG insights), GBP API, Meta + Google Ads APIs

### SPHERE 3 — EMBASSY RESTAURANT (Heritage dining, Delhi NCR)
**Surface:** Revenue today · Health ring · Alert count
**Drill-down:**
- Covers, APC, table turn vs target (dinner)
- Lunch / dinner / delivery mix
- Food cost % vs 32% guardrail; daily breakeven cleared (y/n streak)
- Google rating trajectory + sub-4★ review interception (extend Catering's smart review routing here)
**Sources:** POS, recipe-costed inventory feed, GBP API, review routing system

### SPHERE 4 — EMBASSY CATERING (Luxury catering, est. 1948, lead-driven)
**Surface:** Revenue today (advances) · Health ring · Alert count
**Drill-down:**
- **Qualified leads MTD vs 100–120 target + pace projection**
- Cost per qualified lead vs ceiling; ROAS
- Pipeline value by stage (enquiry → tasting → proposal → confirmed); **stalled-deal detector (>10 days idle = alert with ₹ value)**
- Lead response time vs 15-min SLA
- Lead → tasting → booking conversion %
- Advances collected, event calendar load (next 60 days)
- Geography split (Delhi NCR vs Dehradun CPL comparison)
- Source: Google Sheets workflow now → CRM (PostgreSQL) from ~10 Sep
**Sources:** Sheets/Zapier now, CRM API later, Google + Meta Ads APIs, GBP, review routing

### SHARED SPINE — GEO-ATTENDANCE + INVENTORY (all outlets)
These two systems are not a fifth bubble — they are the **connective tissue inside the God View**:
- Attendance % (geo-verified), on-shift headcount live, overtime anomalies auto-flagged
- Payroll cost as % of revenue per outlet (guardrail: 22%)
- Inventory variance % vs 2% guardrail, wastage trend, items below par, dead stock value
- Purchase price drift on top-20 SKUs (vendor leak detection)

---

## THE GOD VIEW (CENTRE SPHERE)

Opens to exactly five blocks, in this order:

1. **THE NUMBER** — Group MTD vs target, recoverable leaks/month (₹), pipeline value, inventory variance
2. **CONTRIBUTION** — each business's % of group revenue, MTD (one glance = portfolio shape)
3. **ATTENTION QUEUE** — every leak/watch/win across the group, ranked by ₹ impact. Tagged LEAK / WATCH / WIN. Each card names the business, the number, and the recommended move in one sentence
4. **PEOPLE & ASSETS** — attendance, payroll %, stock on hand, blended Google rating
5. **(Phase 2) CASH** — receivables, advances due, payables aging

Rule: the God View never exceeds one scroll on mobile.

---

## ALERT ENGINE — THRESHOLDS (INITIAL SET)

| Trigger | Condition | Class |
|---|---|---|
| Aggregator share | >30% (Basque) | LEAK |
| Food cost | >32% any outlet | LEAK |
| Lead response | >15 min avg (Catering) | LEAK |
| Stalled deal | Proposal idle >10 days | LEAK |
| Weekday fill | <60% (Kampai) | LEAK |
| Inventory variance | >2% any outlet | LEAK |
| Rating trajectory | 3+ sub-4★ in 7 days | LEAK |
| Attendance | <92% outlet-week | WATCH |
| Payroll | >22% of outlet revenue | WATCH |
| Cancelled-order log | Any flagged entry | WATCH |
| Target pace | ≥100% MTD pace | WIN |
| Review velocity | Best-in-90-days week | WIN |

Every LEAK must carry a rupee estimate. An alert without a ₹ number is a feeling, not intelligence.

---

## DATA PIPELINE (BUILD PLAN)

**PHASE 1 — Weeks 1–3 · "Manual-honest"**
Google Sheets as the staging warehouse. One tab per source: POS day-close exports, Meta/Google Ads scheduled exports, GBP monthly pull, Sheets lead tracker (already live for Catering). Dashboard reads from a single consolidated `daily_metrics` sheet via Apps Script JSON endpoint. Ships in days, builds the habit.

**PHASE 2 — Weeks 4–8 · "API-first"**
PostgreSQL warehouse (one schema per business + `group_core`). Connectors: Meta Graph API, Google Ads API, GBP API, POS webhook/CSV ingest, geo-attendance DB, inventory DB. Nightly health-score job + alert engine (cron). Dashboard moves to FastAPI/Node read layer.

**PHASE 3 — Weeks 9–12 · "Intelligence"**
The ₹25K/month AI engine earns its keep here: anomaly detection on daily revenue curves, lead-quality scoring, demand forecasting for inventory par levels, natural-language weekly owner's brief ("Your week in 90 seconds") auto-sent on WhatsApp every Monday 8 AM.

**STACK:** React + Tailwind frontend (PWA, installable on Avantika's phone) · Node/FastAPI · PostgreSQL + Redis · Recharts for depth views · hosted on existing GCP footprint.

---

## MASTER BUILD PROMPT (HAND TO ANY ELITE DEVELOPER / AI BUILDER)

> Build a PWA called **Avantika Central Intelligence**. Canvas Ivory Parchment #FAF7F2 (dark toggle: warm obsidian #12100C — candlelight, never blue-black). Type: Cormorant Garamond 500/600 for display and all numerals; Jost 300–600 for labels and body; labels uppercase, tracked 0.16–0.3em, 10–11px. Accent Estate Gold #C9A84C; alerts Heritage Crimson #8B1A1A rationed to genuine leaks only; positives Sage #6F8B6A.
>
> Home screen = The Constellation: a central 230px God-View sphere and four 172px brand spheres (Basque top, Kampai left, Embassy Restaurant right, Embassy Catering bottom) tethered by 1px dotted hairlines. Each sphere: brand name (Cormorant, uppercase, tracked), today's revenue, and a surrounding SVG health ring (0–100 composite: 30% revenue pace, 20% margin guardrails, 20% demand trend, 15% reputation, 15% ops discipline; sage ≥82, gold 72–81, crimson <72). Crimson pulse badge = open alert count. Above the constellation, a five-stat group strip: revenue today, MTD vs target, group health, attention count, geo-verified attendance.
>
> Tapping any sphere slides a 560px right drawer (full-screen on mobile): eyebrow (business type, gold) → Cormorant title → Revenue Pulse (today, MTD vs target %, 12-day sparkline with last 3 bars hot) → Operating Signals (six KPI cards max, big Cormorant number, small tracked label, sage/crimson delta line) → Revenue Mix (horizontal gold bars; crimson for aggregator share) → Needs Attention (cards tagged LEAK/WATCH/WIN, left-border coded, every leak carrying a ₹/month impact estimate and a one-sentence recommended move).
>
> The God-View drawer holds exactly five blocks: The Number, Contribution bars, the ₹-ranked Attention Queue across all businesses, People & Assets (attendance, payroll %, stock, blended rating), and never exceeds one mobile scroll. Respect prefers-reduced-motion; keyboard focus rings in gold; Esc closes drawers. Every number is a real feed, never a vanity metric: if it doesn't change a decision, it doesn't ship.

---

## WHAT THIS UNLOCKS COMMERCIALLY

This is the **Centralized Dashboard (₹1L setup · ₹15K/month)** line item made tangible — and it is the retention engine for every other line: once the owner's morning ritual runs through a DBS-built screen, the geo-attendance, inventory, AI engine, and per-brand retainers all become load-bearing. The dashboard is not a deliverable; it is the moat.
