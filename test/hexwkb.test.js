import test from 'node:test'
import assert from 'node:assert/strict'
import { compareResult } from '../src/geos/compare.js'
import { displayParts } from '../src/geos/display.js'
import { isHexWkb } from '../src/util.js'
import { geos, run } from './helpers.js'

const POINT = '0101000000000000000000F03F0000000000000040' // POINT (1 2)
const ARC = '01080000000300000000000000000000000000000000000000000000000000F03F000000000000F03F00000000000000400000000000000000'

test('tells hexadecimal WKB from WKT and from other expected values', () => {
  for (const text of [POINT, POINT.toLowerCase(), ` ${POINT}\n`, '010700000000000000']) {
    assert.equal(isHexWkb(text), true, text)
  }
  for (const text of ['', 'POINT (1 2)', 'true', '0', '10', '0.0078', '0FFFFFFF2', '010F0F212']) {
    assert.equal(isHexWkb(text), false, text)
  }
})

test('computes with hexadecimal WKB', () => {
  assert.equal(run('clone', POINT).value, 'POINT (1 2)')
  assert.equal(run('clone', POINT.replace(/(.{8})/g, '$1\n ')).value, 'POINT (1 2)')
  assert.equal(run('distance', POINT, 'POINT (1 5)').value, 3)
})

test('reads big-endian, 3D and EWKB', () => {
  assert.equal(run('clone', '00000000013FF00000000000004000000000000000').value, 'POINT (1 2)')
  assert.equal(run('clone', '01E9030000000000000000F03F00000000000000400000000000000840').value, 'POINT Z (1 2 3)')
  assert.equal(run('clone', '0101000020E6100000000000000000F03F0000000000000040').value, 'POINT (1 2)')
})

test('compares with an expected value in hexadecimal WKB', () => {
  assert.equal(compareResult(geos, run('clone', 'POINT (1 2)'), POINT), true)
  assert.equal(compareResult(geos, run('clone', 'POINT (1 3)'), POINT), false)
})

test('draws the arcs of hexadecimal WKB as lines', () => {
  assert.match(displayParts(geos, ARC)[0], /^LINESTRING \(0 0, /)
})

test('reports invalid hexadecimal WKB and keeps working', () => {
  for (const text of [POINT.slice(0, -1), POINT.slice(0, -4), POINT.replace('0101', '01FF')]) {
    assert.throws(() => run('clone', text), /ParseException/)
  }
  assert.equal(run('clone', POINT).value, 'POINT (1 2)')
})
