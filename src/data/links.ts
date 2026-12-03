export interface LinkItem {
  label: string
  note: string
  url: string
}

/** Software built for the group (shared by every business). */
export const SYSTEMS: LinkItem[] = [
  { label: 'Backend Software', note: 'Basque backend', url: 'https://basquebackend.netlify.app' },
  { label: 'Walk-in Leads', note: 'Staff guest ledger (login required, scoped to your outlet login)', url: 'https://walk-in-leads.antideploy.com/admin' },
  { label: 'Guest Check-in', note: 'Guest walk-in form (choose the outlet on the page)', url: 'https://walk-in-leads.antideploy.com/' },
  { label: 'HR / Attendance', note: 'Geo-attendance admin', url: 'https://geo-attend-main.netlify.app/login' },
  { label: 'Service / Reporting', note: 'Manager service reports', url: 'https://managerform.netlify.app/' },
]

/** Brand pages per business key (Constellation sphere key). */
export const BRAND_LINKS: Record<string, LinkItem[]> = {
  basque: [
    { label: 'Website', note: 'basquedehradun.com', url: 'https://basquedehradun.com' },
    { label: 'Instagram', note: '@experiencebasque', url: 'https://instagram.com/experiencebasque' },
  ],
  kampai: [
    { label: 'Website', note: 'kampai.in', url: 'https://kampai.in' },
    { label: 'Instagram', note: '@experiencekampai', url: 'https://instagram.com/experiencekampai' },
  ],
  embassyR: [{ label: 'Instagram', note: '@theembassyindia', url: 'https://instagram.com/theembassyindia' }],
  embassyC: [
    { label: 'Website', note: 'embassycatering.in', url: 'https://embassycatering.in' },
    { label: 'Instagram', note: '@the_embassycatering', url: 'https://instagram.com/the_embassycatering' },
  ],
}

/** Exact outlet names the walk-in-leads app understands in ?outlet=. */
const WALKIN_OUTLET: Record<string, string> = { kampai: 'Kampai', basque: 'Basque' }

/** Software links, with the walk-in links opening the business's own outlet when it has exactly one. */
export function systemsFor(bizKey?: string): LinkItem[] {
  const outlet = bizKey ? WALKIN_OUTLET[bizKey] : undefined
  if (!outlet) return SYSTEMS
  const q = `?outlet=${encodeURIComponent(outlet)}`
  return SYSTEMS.map((l) =>
    l.label === 'Walk-in Leads'
      ? { ...l, url: `${l.url}${q}`, note: `${outlet} guest ledger (login required)` }
      : l.label === 'Guest Check-in'
        ? { ...l, url: `${l.url}${q}`, note: `${outlet} guest form` }
        : l,
  )
}
