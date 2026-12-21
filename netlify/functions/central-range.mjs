// Numbers collected in a range, per outlet, for the home tile and the brand card.
// Served from the central table the collector fills; a range the collector has not stored answers
// with an empty map so the page falls back rather than showing a sum that over-counts.
import { json, sessionValid } from './_auth.mjs'
import { rangeNumbers, istDate, addDays } from './_central.mjs'

const KEYS = {
  Kampai: 'kampai',
  Basque: 'basque',
  'Embassy Elan': 'elan',
  'Embassy Vasant Kunj': 'vasantkunj',
  'Embassy Restaurant': 'embassy',
  'Embassy Catering': 'embassyC',
}

export default async (req) => {
  if (!sessionValid(req)) return json({ error: 'unauthorized' }, 401)
  const url = new URL(req.url)
  const to = url.searchParams.get('to') || istDate()
  const from = url.searchParams.get('from') || addDays(to, -29)
  const numbers = await rangeNumbers(from, to)
  return json({
    from,
    to,
    source: 'walk-in-leads',
    numbers: Object.fromEntries(Object.entries(numbers).map(([outlet, value]) => [KEYS[outlet] ?? outlet, value])),
  })
}
