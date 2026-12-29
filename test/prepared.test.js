import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from './helpers.js'

const SQUARE = 'POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))'
const FAR_POINT = 'POINT (13 14)'

const predicates = ['Contains', 'ContainsProperly', 'CoveredBy', 'Covers', 'Crosses', 'Disjoint', 'Intersects', 'Overlaps', 'Touches', 'Within']
const table = {
  'POINT (5 5)': '1101001000',
  'POINT (0 5)': '0001001010',
  'POINT (20 20)': '0000010000',
  'LINESTRING (5 5, 20 5)': '0000101000',
  [SQUARE]: '1011001001',
  'POLYGON ((5 5, 15 5, 15 15, 5 15, 5 5))': '0000001100'
}
for (const [b, expected] of Object.entries(table)) {
  test(`predicates of a prepared square and ${b}`, () => {
    const actual = predicates.map(name => Number(run(`prepared${name}`, SQUARE, b).value)).join('')
    assert.equal(actual, expected)
  })
}

test('predicates with coordinates', () => {
  assert.equal(run('preparedContainsXY', SQUARE, '', ['0', '5']).value, false)
  assert.equal(run('preparedIntersectsXY', SQUARE, '', ['0', '5']).value, true)
})

test('relations', () => {
  assert.equal(run('preparedRelate', SQUARE, 'POINT (5 5)').value, '0F2FF1FF2')
  assert.equal(run('preparedRelatePattern', SQUARE, 'POINT (5 5)', ['T********']).value, true)
})

test('distances', () => {
  assert.equal(run('preparedDistance', SQUARE, FAR_POINT).value, 5)
  assert.equal(run('preparedDistanceWithin', SQUARE, FAR_POINT, ['4.9']).value, false)
  assert.equal(run('preparedDistanceWithin', SQUARE, FAR_POINT, ['5']).value, true)
  assert.equal(run('preparedNearestPoints', SQUARE, FAR_POINT).value, 'LINESTRING (10 10, 13 14)')
})
