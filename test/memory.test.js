import test from 'node:test'
import assert from 'node:assert/strict'
import initGeosJs from 'geos-wasm'
import { withScope } from '../src/geos/memory.js'

const geos = await initGeosJs()

test('round-trips WKT', () => {
  const wkt = withScope(geos, s => s.writeWkt(s.readGeom('POINT (1 2)')))
  assert.equal(wkt, 'POINT (1 2)')
})

test('reads and frees strings returned by GEOS', () => {
  const relation = withScope(geos, s =>
    s.takeString(geos.GEOSRelate(s.readGeom('POINT (0 0)'), s.readGeom('POINT (0 0)'))))
  assert.equal(relation, '0FFFFFFF2')
})

test('passes an array of geometry pointers', () => {
  const wkt = withScope(geos, s => {
    const lines = ['LINESTRING (0 0, 1 0)', 'LINESTRING (1 0, 1 1)', 'LINESTRING (1 1, 0 0)'].map(s.readGeom)
    return s.writeWkt(s.own(geos.GEOSPolygonize_valid(s.pointers(lines), lines.length)))
  })
  assert.equal(wkt, 'POLYGON ((1 0, 0 0, 1 1, 1 0))')
})

test('releases a geometry once even if it is registered twice', () => {
  const wkt = withScope(geos, s => s.writeWkt(s.own(s.own(s.readGeom('POINT (1 2)')))))
  assert.equal(wkt, 'POINT (1 2)')
})

test('releases in reverse order when the callback throws', () => {
  const order = []
  assert.throws(() => withScope(geos, s => {
    s.defer(() => order.push('first'))
    s.defer(() => order.push('second'))
    throw new Error('boom')
  }), /boom/)
  assert.deepEqual(order, ['second', 'first'])
})
