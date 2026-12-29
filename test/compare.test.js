import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { compareResult } from '../src/geos/compare.js'

const wkt = value => ({ type: 'wkt', value })
const same = (result, expected, options) => compareResult(geos, result, expected, options)

test('compares geometries regardless of direction and start point', () => {
  assert.equal(same(wkt('LINESTRING (1 0, 0 0)'), 'LINESTRING (0 0, 1 0)'), true)
  assert.equal(same(wkt('POINT (0 0)'), 'POINT (0 0.05)'), false)
})

test('treats empty geometries as equal', () => {
  assert.equal(same(wkt('POINT EMPTY'), 'POINT EMPTY'), true)
})

test('applies the tolerance to geometries and numbers', () => {
  assert.equal(same(wkt('POINT (0 0)'), 'POINT (0 0.05)', { tolerance: 0.1 }), true)
  assert.equal(same({ type: 'float', value: 1.05 }, '1', { tolerance: 0.1 }), true)
  assert.equal(same({ type: 'float', value: 1.05 }, '1'), false)
})

test('accepts infinite numbers', () => {
  assert.equal(same({ type: 'float', value: Infinity }, 'Infinity'), true)
  // JTS writes Double.MAX_VALUE where GEOS returns infinity
  assert.equal(same({ type: 'float', value: Infinity }, '1.7976931348623157E308'), true)
})

test('compares booleans and strings ignoring case and surrounding space', () => {
  assert.equal(same({ type: 'boolean', value: true }, ' True '), true)
  assert.equal(same({ type: 'boolean', value: false }, 'true'), false)
  assert.equal(same({ type: 'string', value: '0FFFFFFF2' }, '0fffffff2 '), true)
})

test('compares buffers by area and boundary distance', () => {
  const buffer = (width, segments) => run('buffer', 'POINT (0 0)', '', [width, segments])
  const options = { matcher: 'BufferResultMatcher', distance: 100 }
  const expected = buffer('100', '64').value
  assert.equal(same(buffer('100', '63'), expected), false)
  assert.equal(same(buffer('100', '63'), expected, options), true)
  assert.equal(same(buffer('110', '64'), expected, options), false)
  assert.equal(same(wkt('POLYGON EMPTY'), 'POLYGON EMPTY', options), true)
  assert.equal(same(wkt('POLYGON EMPTY'), expected, options), false)
})
