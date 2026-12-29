import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { compute } from '../src/geos/compute.js'

const A = 'POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))'
const B = 'POLYGON ((5 5, 15 5, 15 15, 5 15, 5 5))'

test('accepts overlays whose areas agree and draws the union', () => {
  const { type, value, note, parts } = run('overlayAreaTest', A, B)
  assert.deepEqual([type, value, note], ['boolean', true, 'largest relative error: 0'])
  assert.equal(run('area', parts[0]).value, 175)
})

test('does not check areas when a geometry has none', () => {
  const { value, note } = run('overlayAreaTest', A, 'LINESTRING (0 0, 20 20)')
  assert.deepEqual([value, note], [true, 'not checked: A or B has no area'])
})

test('returns the largest difference between the areas', () => {
  const { type, value, note } = run('areaTest', A, B)
  assert.deepEqual([type, value, note], ['float', 0, undefined])
})

test('names the identity that does not hold', () => {
  // An intersection that loses its area
  const broken = { ...geos, GEOSIntersection: () => geos.GEOSGeom_createEmptyPolygon() }
  const request = { a: A, b: B }
  const areaTest = compute(broken, { name: 'areaTest', ...request })
  assert.deepEqual([areaTest.value, areaTest.note], [25, 'A = (A ∩ B) + (A - B)'])
  const overlayAreaTest = compute(broken, { name: 'overlayAreaTest', ...request })
  assert.deepEqual([overlayAreaTest.value, overlayAreaTest.note],
    [false, 'largest relative error: 0.125\nA = (A ∩ B) + (A - B)'])
})

test('measures the union of the members', () => {
  const overlapping = 'GEOMETRYCOLLECTION (POLYGON ((0 0, 2 0, 2 1, 0 1, 0 0)), POLYGON ((1 0, 3 0, 3 1, 1 1, 1 0)))'
  assert.equal(run('unionArea', overlapping).value, 3)
  const { type, value, parts } = run('unionLength', 'MULTILINESTRING ((0 0, 2 0), (1 0, 3 0))')
  assert.deepEqual([type, value, parts.length], ['float', 3, 1])
})
