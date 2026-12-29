import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'

const SQUARE = 'POLYGON ((0 0, 2 0, 2 2, 0 2, 0 0))'

test('returns typed values', () => {
  assert.partialDeepStrictEqual(run('area', SQUARE), { type: 'float', value: 4 })
  assert.partialDeepStrictEqual(run('intersects', 'POINT (0 0)', 'POINT (0 0)'), { type: 'boolean', value: true })
  assert.partialDeepStrictEqual(run('relate', 'POINT (0 0)', 'POINT (0 0)'), { type: 'string', value: '0FFFFFFF2' })
})

test('ignores the case of the operation name', () => {
  assert.equal(run('AREA', SQUARE).value, 4)
})

test('returns geometries as GEOS produced them, without normalizing', () => {
  assert.partialDeepStrictEqual(run('reverse', 'LINESTRING (0 0, 10 0)'), { type: 'wkt', value: 'LINESTRING (10 0, 0 0)' })
})

test('passes arguments in order', () => {
  assert.equal(run('distanceWithin', 'POINT (0 0)', 'POINT (3 4)', ['5']).value, true)
  assert.equal(run('distanceWithin', 'POINT (0 0)', 'POINT (3 4)', ['4.9']).value, false)
  assert.equal(run('relatePattern', 'POINT (0 0)', 'POINT (0 0)', ['0********']).value, true)
})

test('polygonizes the members of a collection', () => {
  assert.equal(run('polygonize', 'MULTILINESTRING ((0 0, 1 0), (1 0, 1 1), (1 1, 0 0))').value,
    'GEOMETRYCOLLECTION (POLYGON ((1 0, 0 0, 1 1, 1 0)))')
})

test('rejects unknown operations', () => {
  assert.throws(() => run('nope', SQUARE), /"nope" operation not supported/)
})

test('reports invalid WKT and keeps working after thousands of errors', () => {
  assert.throws(() => run('area', 'POINT (1'), /ParseException/)
  for (let i = 0; i < 5000; i++) assert.throws(() => run('area', 'POINT (1'))
  assert.equal(run('area', SQUARE).value, 4)
})

test('does not leak memory', () => {
  const big = 'LINESTRING (' + Array.from({ length: 20000 }, (_, i) => `${i} ${i % 7}`).join(', ') + ')'
  for (let i = 0; i < 20; i++) run('envelope', big)
  const before = geos.Module.HEAPU8.length
  for (let i = 0; i < 100; i++) run('envelope', big)
  assert.equal(geos.Module.HEAPU8.length, before)
})
