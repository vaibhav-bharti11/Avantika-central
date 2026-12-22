import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPayload, extractTab, parseCsvRows, parseLeadDate, parseFollowUpDate, normalisePhone, stageFor } from '../netlify/functions/_leads.mjs'

const TR_HEADER = ['Enquiry\nDate', 'Name', 'Phone Number', 'Interested In', 'Preferred Date', 'Preferred Time', 'Number of Guests', 'Email', 'Status', 'Next Followup Date', 'Lead Quality', 'POC', 'Call Summary', 'Follow-up 1', 'Follow-up 2', 'Final Outcome']

const tab = (rows) => ({ 'Table Reservation': rows, 'Party Leads': [], 'Kids Birthday Party': [], 'Wedding Leads': [], 'Whatsapp Leads': [] })

test('csv reader keeps ragged rows and quoted commas', () => {
  const rows = parseCsvRows('a,b,c\n1,"x,1"\n2,3,4\n')
  assert.deepEqual(rows, [['a', 'b', 'c'], ['1', 'x,1'], ['2', '3', '4']])
  assert.throws(() => parseCsvRows('<html>not csv'))
})

test('dates: sheet formats, ISO timestamps, and a year inferred backwards', () => {
  assert.equal(parseLeadDate('25 November', 2026), '2026-11-25')
  assert.equal(parseLeadDate('2 December 2026', 2026), '2026-12-02')
  assert.equal(parseLeadDate('20-11-2026', 2026), '2026-11-20')
  assert.equal(parseLeadDate('2026-11-25T00:13:51-05:00', 2026), '2026-11-25')
  assert.equal(parseLeadDate('3 January', 2026), '2026-01-03')
  assert.equal(parseLeadDate('', 2026), null)
  assert.equal(parseLeadDate('next week', 2026), null)
  assert.equal(parseFollowUpDate('02-Dec-2026'), '2026-12-02')
  assert.equal(parseFollowUpDate('2nd Dec evening as guest did not answer the call'), '2026-12-02')
  assert.equal(parseFollowUpDate('guest asked to call tomorrow'), null)
})

test('phone numbers are compared on the last ten digits', () => {
  assert.equal(normalisePhone('+91 97587 78607'), '9758778607')
  assert.equal(normalisePhone('9758778607'), '9758778607')
  assert.equal(normalisePhone(''), '')
})

test('stage mapping follows the values the team types', () => {
  const s = (r) => stageFor({ notes: [], ...r })
  assert.equal(s({ status: 'Pending to Call' }), 'not_contacted')
  assert.equal(s({ status: '' }), 'not_contacted')
  assert.equal(s({ status: 'Called' }), 'contacted')
  assert.equal(s({ intent: 'MESSAGED' }), 'contacted')
  assert.equal(s({ intent: 'Call Back' }), 'contacted')
  assert.equal(s({ status: "Didn't pick up" }), 'no_answer')
  assert.equal(s({ intent: 'did not pick' }), 'no_answer')
  assert.equal(s({ quality: 'Interested' }), 'interested')
  assert.equal(s({ intent: 'Interesed' }), 'interested')
  assert.equal(s({ quality: 'Not Interested' }), 'not_interested')
  assert.equal(s({ quality: 'Irrelevant' }), 'irrelevant')
  assert.equal(s({ intent: 'Converted' }), 'converted')
  assert.equal(s({ notes: ['Converted to 5 PAX table - 29th Nov'] }), 'converted')
  // A call summary that merely mentions reserving is not a booking.
  assert.equal(s({ status: 'Called', notes: ['Guest wanted to reserve a table for 27 Nov, menu sent'] }), 'contacted')
  assert.equal(s({ status: 'Called', notes: ['No open space - no conversion due to this'] }), 'contacted')
})

test('pre-filled blank rows and Meta test rows are not leads', () => {
  const rows = [
    TR_HEADER,
    ['25 November', 'A', '9758778607', 'happy hours', '', '', '2 guests', '', 'Called', '', 'Interested', 'Amit', 'ok'],
    ['', '', '', '', '', '', '', '', 'Pending to Call'],
    ['', '', '', '', '', '', '', '', 'Pending to Call'],
    ['25 November', '<test lead: dummy data for full_name>', '<test lead: dummy data for phone_number>', '', '', '', '', '', 'us'],
  ]
  const out = extractTab({ tab: 'Table Reservation', nature: 'table', headerRow: 1 }, rows, 2026)
  assert.equal(out.records.length, 1)
  assert.equal(out.skipped.empty, 2)
  assert.equal(out.skipped.test, 1)
  assert.equal(out.records[0].status, 'Called')
})

test('a lead on two tabs counts once, at its furthest stage', () => {
  const party = [
    ['Auto-generated Meta leads. Do not edit or modify.'],
    ['Date', 'Full Name', 'Phone Number', 'Email Address', 'Event Type', 'No of Guests', 'Preferred Event Date', 'Status', 'Next Followup Date', 'POC', 'Lead Quality', 'Call Summary', 'Follow-up 1', 'Follow-up 2', 'Final Outcome'],
    ['23 November', 'A', '7893000815', '', 'birthday party', '1-20', '', 'Called', '', 'Disha', 'Not Interested', 'no space'],
  ]
  const wedding = [
    ['Auto-generated Meta leads. Do not edit or modify.'],
    ['Date', 'Full Name', 'Phone Number', 'Email Address', 'Event Type', 'No of Guests', 'Preferred Event Date', 'Status', 'Next Followup Date', 'Lead Quality', 'POC', 'Call Summary', 'Follow-up 1', 'Follow-up 2', 'Final Outcome'],
    ['25 November', 'A', '+91 78930 00815', '', 'wedding celebrations', '100-200', '', 'Called', '', 'Interested', 'Disha', 'keen'],
  ]
  const payload = buildPayload({ ...tab([]), 'Party Leads': party, 'Wedding Leads': wedding }, { from: '2026-11-01', to: '2026-11-30', today: '2026-12-22' })
  assert.equal(payload.totals.leads, 1)
  assert.equal(payload.stages.find((s) => s.key === 'interested').count, 1)
  assert.equal(payload.totals.duplicatesCollapsed, 1)
  // The earliest record decides the nature, so a party enquiry later worked as a wedding stays a party lead.
  assert.equal(payload.byNature.find((n) => n.key === 'party').count, 1)
})

test('payload counts, funnel drops and overdue follow-ups', () => {
  const rows = [
    TR_HEADER,
    ['25 November', 'A', '9758778607', '', '', '', '', '', 'Called', '', 'Interested', '', ''],
    ['26 November', 'B', '8982914415', '', '', '', '', '', "Didn't pick up", '02-Dec-2026', '', '', ''],
    ['27 November', 'C', '8077004368', '', '', '', '', '', 'Pending to Call', '', '', '', ''],
    ['28 November', 'D', '9000000001', '', '', '', '', '', 'Called', '20-Dec-2026', 'Not Interested', '', ''],
    ['29 November', 'E', '9000000002', '', '', '', '', '', 'Called', '', 'Interested', '', 'Converted to 4 pax table'],
  ]
  const payload = buildPayload(tab(rows), { from: '2026-11-01', to: '2026-11-30', today: '2026-12-22' })
  assert.equal(payload.totals.leads, 5)
  assert.equal(payload.stages.find((s) => s.key === 'converted').count, 1)
  assert.equal(payload.stages.find((s) => s.key === 'not_contacted').count, 1)
  const funnel = Object.fromEntries(payload.funnel.map((f) => [f.key, f.count]))
  assert.deepEqual(funnel, { enquired: 5, attempted: 4, reached: 3, interested: 2, converted: 1 })
  assert.equal(payload.funnel[1].drop, 1)
  // B is the only open lead with a date that has passed; A and C have no date at all.
  assert.equal(payload.overdue.count, 1)
  assert.equal(payload.overdue.openWithoutFollowUpDate, 2)
  assert.equal(payload.conversion.converted, 1)
  assert.equal(payload.conversion.total, 5)
})

test('no guest identity reaches the payload', () => {
  const rows = [TR_HEADER, ['25 November', 'Amol Upadhyaya', '9758778607', '', '', '', '', 'amolup@gmail.com', 'Called', '', 'Interested', '', 'Mr Amol wanted a table']]
  const json = JSON.stringify(buildPayload(tab(rows), { from: '2026-11-01', to: '2026-11-30', today: '2026-12-22' }))
  for (const secret of ['Amol', '9758778607', 'amolup', '@gmail', 'wanted a table']) assert.equal(json.includes(secret), false)
})

test('a tab that cannot be read is reported, not silently zero', () => {
  const payload = buildPayload({ 'Table Reservation': [TR_HEADER] }, { from: '2026-11-01', to: '2026-11-30', today: '2026-12-22' })
  assert.equal(payload.issues.filter((i) => i.includes('could not be read')).length, 4)
})
