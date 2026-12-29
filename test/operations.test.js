import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { findOperation, operationGroups, searchOperations } from '../src/operations/index.js'

const operations = operationGroups().flatMap(group => group.operations)

test('names are unique and point to existing GEOS functions', () => {
  const names = operations.map(({ name }) => name.toLowerCase())
  assert.equal(new Set(names).size, names.length)
  for (const { name, fn } of operations) assert.equal(typeof geos[fn], 'function', name)
})

test('finds operations regardless of case', () => {
  assert.equal(findOperation('CONVEXHULL').name, 'convexHull')
  assert.equal(findOperation('nope'), undefined)
})

test('has all operations', () => {
  assert.equal(operations.length, 136)
})

const search = (query) => searchOperations(query).flatMap(group => group.operations).map(({ name }) => name)

test('searches operations by all words, regardless of case and order', () => {
  assert.deepEqual(search('HULL convex'), ['convexHull'])
  assert.deepEqual(search('  is valid reason '), ['isValidReason'])
  assert.deepEqual(search('no such operation'), [])
})

test('searches in the name of the GEOS function and of the group', () => {
  assert.deepEqual(search('GEOSPolygonize_full'), ['polygonizeFull'])
  assert.ok(search('overlay').includes('snap'))
})

test('keeps the groups that have a match, and all of them without a query', () => {
  assert.deepEqual(searchOperations('voronoi').map(({ label }) => label), ['Construction'])
  assert.deepEqual(searchOperations(' '), operationGroups())
})

test('default arguments are valid', () => {
  for (const { name, args } of operations) {
    for (const { label, type, default: value, min = -Infinity, max = Infinity } of args) {
      if (type !== 'string') assert.ok(Number(value) >= min && Number(value) <= max, `${name} ${label}`)
    }
  }
})

test('uses the default for arguments that are not given', () => {
  assert.equal(run('distanceWithin', 'POINT (0 0)', 'POINT (0 0)').value, true)
})

test('rejects arguments that are blank, not numeric or out of range', () => {
  assert.throws(() => run('buffer', 'POINT (0 0)', '', ['', '8']), /Width must be a number/)
  assert.throws(() => run('buffer', 'POINT (0 0)', '', ['abc', '8']), /Width must be a number/)
  assert.throws(() => run('buffer', 'POINT (0 0)', '', ['1', '2.5']), /Quadrant Segs must be an integer/)
  assert.throws(() => run('subdivideByGrid', 'POINT (0 0)', '', ['0', '0', '1', '1', '0']), /NX must be at least 1/)
  assert.throws(() => run('setPrecision', 'POINT (0 0)', '', ['1', '9']), /Flags must be between 0 and 2/)
})

test('names the missing geometry', () => {
  assert.throws(() => run('intersects', 'POINT (0 0)', ''), /intersects needs Geometry B/)
  assert.throws(() => run('area', ''), /area needs Geometry A/)
})

test('clips by a rectangle', () => {
  assert.equal(run('clipByRect', 'LINESTRING (0 0, 10 10)', '', ['2', '2', '5', '5']).value, 'LINESTRING (2 2, 5 5)')
})

test('returns the distance of a projected point', () => {
  const { type, value } = run('project', 'LINESTRING (0 0, 10 0)', 'POINT (3 4)')
  assert.deepEqual([type, value], ['float', 3])
})

test('returns the minimum clearance', () => {
  const { type, value } = run('minimumClearance', 'POLYGON ((0 0, 10 0, 10 1, 0 1, 0 0))')
  assert.deepEqual([type, value], ['float', 1])
})

test('uses the grid size of a unary union', () => {
  assert.equal(run('unaryUnionPrec', 'POINT (1.4 1.4)', '', ['1']).value, 'POINT (1 1)')
})

const fixed = scale => ({ type: 'FIXED', scale })

test('rounds input to the scale of a fixed precision model', () => {
  assert.equal(run('clone', 'POINT (123.456 78.9)', '', [], fixed(100)).value, 'POINT (123.46 78.9)')
})

test('does not repair invalid input when rounding', () => {
  const bowtie = 'POLYGON ((0 0, 10 10, 10 0, 0 10, 0 0))'
  assert.equal(run('isValid', bowtie, '', [], fixed(1)).value, false)
  assert.equal(run('clone', bowtie, '', [], fixed(1)).value, bowtie)
})

test('rejects a scale that is not a positive number', () => {
  assert.throws(() => run('clone', 'POINT (1 1)', '', [], fixed(0)), /Scale must be a positive number/)
  assert.throws(() => run('clone', 'POINT (1 1)', '', [], fixed(NaN)), /Scale must be a positive number/)
})

test('choices match the enums of GEOS', () => {
  const enums = {
    'End Cap Style': geos.GEOSBufCapStyles,
    'Join Style': geos.GEOSBufJoinStyles,
    Method: geos.GEOSMakeValidMethods,
    Flags: geos.GEOSPrecisionRules,
    Mode: geos.GEOSPolygonHullParameterModes,
    'Boundary Node Rule': geos.GEOSRelateBoundaryNodeRules,
    'Overlap Merge': geos.GEOSOverlapMerge
  }
  const args = operations.flatMap(({ args }) => args).filter(({ choices }) => choices)
  for (const { label, choices } of args) {
    // The edge types are only documented, geos-wasm has no enum for them
    const values = label === 'Edge Type' ? [0, 1, 2] : [...new Set(Object.values(enums[label]))]
    assert.deepEqual(choices.map(({ value }) => value), values, label)
  }
})
