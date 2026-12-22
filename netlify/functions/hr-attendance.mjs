import { feedHandler } from './_feeds.mjs'
import { liveFeed } from './_live.mjs'

// Names come live from the attendance app; the workbook is only a fallback for a deployment with no
// source configured.
const sheet = feedHandler('HRAttendance')

export default async (req) => (await liveFeed('HRAttendance', req)) ?? sheet(req)
