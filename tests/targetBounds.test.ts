import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_TARGET, MIN_TARGET, targetInBounds } from '../src/data/targetBounds.ts'
import { MAX_TARGET as SERVER_MAX, MIN_TARGET as SERVER_MIN } from '../netlify/functions/_targets.mjs'

// QA-003: the form accepted 100000001 and 987654321 while the server caps at 100000000.
test('the client bounds are the server bounds', () => {
  assert.equal(MIN_TARGET, SERVER_MIN)
  assert.equal(MAX_TARGET, SERVER_MAX)
})

test('the form refuses what the server would refuse', () => {
  assert.equal(targetInBounds('100000001'), false)
  assert.equal(targetInBounds('987654321'), false)
  assert.equal(targetInBounds('9999'), false)
  assert.equal(targetInBounds('10000'), true)
  assert.equal(targetInBounds('100000000'), true)
  assert.equal(targetInBounds('2500000'), true)
})
