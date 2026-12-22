import { feedHandler } from './_feeds.mjs'
import { liveFeed } from './_live.mjs'

// Approved leave comes live from the attendance app; the workbook is only a fallback.
const sheet = feedHandler('HRLeaves')

export default async (req) => (await liveFeed('HRLeaves', req)) ?? sheet(req)
