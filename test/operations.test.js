import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { findOperation, operationGroups } from '../src/operations/index.js'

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

test('keeps the operations of the previous version', () => {
  assert.equal(operations.length, 71)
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
  assert.throws(() => run('setPrecision', 'POINT (0 0)', '', ['1', '9']), /Flags must be between 0 and 2/)
})

test('names the missing geometry', () => {
  assert.throws(() => run('intersects', 'POINT (0 0)', ''), /intersects needs Geometry B/)
  assert.throws(() => run('area', ''), /area needs Geometry A/)
})
