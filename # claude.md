# claude.md
- Stack: React 18 + Vite + Tailwind. FastAPI read layer, PostgreSQL. No Next.js.
- prototype.html is the design contract. Pixel-match it. Copy its CSS variables verbatim into the token system. Never invent colors, fonts, or layouts.
- ARCHITECTURE.md defines all KPIs, health-score weights, alert thresholds. Never invent metrics.
- Components must be data-source agnostic: every card/ring/drawer takes props, fetches nothing itself. One data layer (hooks) talks to APIs.
- Mobile-first PWA. prefers-reduced-motion respected. Esc closes drawers.
- Ask before adding any dependency beyond: recharts, zustand, react-query.
- Small commits per module. No placeholder, lorem or demo data anywhere: a section with no source shows the phase 2 lock, never sample figures.