import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { displayParts } from '../src/geos/display.js'

test('drops empty members and flattens collections', () => {
  assert.deepEqual(displayParts(geos, 'GEOMETRYCOLLECTION (MULTILINESTRING EMPTY, MULTILINESTRING ((2 0, 8 0)))'),
    ['MULTILINESTRING ((2 0, 8 0))'])
  assert.deepEqual(displayParts(geos, 'GEOMETRYCOLLECTION (GEOMETRYCOLLECTION (POINT (1 1)), POLYGON EMPTY)'),
    ['POINT (1 1)'])
})

test('splits multi geometries only when a member is empty', () => {
  assert.deepEqual(displayParts(geos, 'MULTIPOINT ((1 1), EMPTY)'), ['POINT (1 1)'])
  assert.deepEqual(displayParts(geos, 'MULTIPOINT ((1 1), (2 2))'), ['MULTIPOINT ((1 1), (2 2))'])
})

test('returns nothing for empty geometries', () => {
  assert.deepEqual(displayParts(geos, 'POLYGON EMPTY'), [])
  assert.deepEqual(displayParts(geos, 'GEOMETRYCOLLECTION EMPTY'), [])
})

test('results carry the parts to draw', () => {
  assert.deepEqual(run('clone', 'GEOMETRYCOLLECTION (POINT (1 1), POINT EMPTY)').parts, ['POINT (1 1)'])
  assert.deepEqual(run('area', 'POINT (1 1)').parts, [])
})
