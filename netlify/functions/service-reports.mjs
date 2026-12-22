import { feedHandler } from './_feeds.mjs'
import { liveFeed } from './_live.mjs'

// Per-type filed and missed come live from the service app's own project; the workbook is only a
// fallback for a deployment with no source configured.
const sheet = feedHandler('ServiceReports')

export default async (req) => (await liveFeed('ServiceReports', req)) ?? sheet(req)
