import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { displayParts } from '../src/geos/display.js'

const ARC = 'CIRCULARSTRING (0 0, 1 1, 2 0)'
const countPoints = wkt => wkt.split(',').length

test('converts an arc to a line with the given step', () => {
  const { value } = run('curveToLine', ARC)
  assert.match(value, /^LINESTRING \(0 0, /)
  assert.ok(countPoints(value) > 10, value)
  assert.ok(countPoints(run('curveToLine', ARC, '', ['30']).value) < countPoints(value))
})

test('shows the curve as text and draws it as lines', () => {
  const disk = run('buffer', 'POINT (0 0)', '', ['10', '16']).value
  const { value, parts } = run('lineToCurve', disk)
  assert.match(value, /^CURVEPOLYGON \(CIRCULARSTRING \(/)
  assert.equal(parts.length, 1)
  assert.match(parts[0], /^POLYGON \(\(/)
})

test('draws curves inside collections', () => {
  const parts = displayParts(geos, `GEOMETRYCOLLECTION (POINT (1 1), ${ARC})`)
  assert.equal(parts[0], 'POINT (1 1)')
  assert.match(parts[1], /^LINESTRING/)
})

test('does not convert curves silently for operations without curve support', () => {
  assert.throws(() => run('buffer', ARC, '', ['1', '8']), /UnsupportedOperationException/)
})
