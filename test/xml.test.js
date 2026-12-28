import test from 'node:test'
import assert from 'node:assert/strict'
import { diffBaseline, readBaseline, runAll } from './xml/runner.js'

test('separates regressions from improvements', () => {
  const baseline = { 'x#1.1': 'mismatch', 'x#1.2': 'unsupported', 'x#1.4': 'mismatch', 'x#1.5': 'unsupported', 'x#1.6': 'exception' }
  const actual = { 'x#1.1': 'exception', 'x#1.2': 'pass', 'x#1.3': 'mismatch', 'x#1.4': 'mismatch', 'x#1.5': 'mismatch', 'x#1.6': 'unsupported' }
  assert.deepEqual(diffBaseline(baseline, actual), {
    regressions: ['x#1.1', 'x#1.3', 'x#1.6'],
    improvements: ['x#1.2', 'x#1.5']
  })
})

test('runs every XML test at least as well as the baseline', async (t) => {
  const actual = await runAll()
  assert.equal(Object.keys(actual).length, 10211)
  const { regressions, improvements } = diffBaseline(readBaseline(), actual)
  if (improvements.length > 0) {
    t.diagnostic(`${improvements.length} improvements: run "npm run test:baseline" to record them`)
  }
  assert.deepEqual(regressions.slice(0, 20).map(key => `${key}: ${actual[key]}`), [], `${regressions.length} regressions`)
})
