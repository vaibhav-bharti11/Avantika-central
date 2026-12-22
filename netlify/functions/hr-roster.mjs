import { feedHandler } from './_feeds.mjs'
import { liveFeed } from './_live.mjs'

// The roster comes from the attendance app, which is the app that owns shifts; the workbook is only a
// fallback for a deployment with no source configured.
const sheet = feedHandler('HRRoster')

export default async (req) => (await liveFeed('HRRoster', req)) ?? sheet(req)
