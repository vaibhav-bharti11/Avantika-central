/**
 * Where each block's figures come from, so every block that shows fetched data can say so and link
 * there. Section 13 of the brief: a number without its source is a number nobody can check.
 *
 * Only software we actually read from is listed. A block whose source is not connected says so in
 * its own No data or not-connected state and carries no link, because there is nothing to link to.
 */
export interface Source {
  name: string
  url: string
}

export const SOURCES = {
  geo: { name: 'GeoAttend', url: 'https://geo-attend-main.netlify.app/login' },
  service: { name: 'Manager service app', url: 'https://managerform.netlify.app/' },
  leads: { name: 'Walk-in Leads', url: 'https://walk-in-leads.antideploy.com/' },
  petpooja: { name: 'Petpooja', url: 'https://www.petpooja.com/' },
  google: { name: 'Google reviews', url: 'https://www.google.com/maps' },
  zomato: { name: 'Zomato', url: 'https://www.zomato.com' },
  tripadvisor: { name: 'TripAdvisor', url: 'https://www.tripadvisor.in' },
  instagram: { name: 'Instagram', url: 'https://www.instagram.com/' },
} as const satisfies Record<string, Source>

export type SourceKey = keyof typeof SOURCES
