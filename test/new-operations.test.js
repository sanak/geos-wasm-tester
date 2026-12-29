import test from 'node:test'
import assert from 'node:assert/strict'
import { geos, run } from './helpers.js'
import { compareResult } from '../src/geos/compare.js'

const LINE = 'LINESTRING (0 0, 10 0)'
const SLOPE = 'LINESTRING (0 1, 10 2)'
const BOWTIE = 'POLYGON ((0 0, 10 10, 10 0, 0 10, 0 0))'
const NOTCH = 'POLYGON ((0 0, 5 1, 10 0, 10 10, 0 10, 0 0))'
const BOX = 'POLYGON ((0 0, 0 10, 10 10, 10 0, 0 0))'

/** Checks geometries by shape, regardless of direction and order. */
const testShapes = (rows) => {
  for (const [name, a, b, args, expected] of rows) {
    test(`${name} ${args.join(' ')}`.trim(), () => {
      const { type, value } = run(name, a, b, args)
      assert.equal(type, 'wkt')
      assert.ok(compareResult(geos, { type, value }, expected), `${value}\nshould equal\n${expected}`)
    })
  }
}

/** Checks the exact value, for results where direction or order matters. */
const testValues = (rows) => {
  for (const [name, a, b, args, expected, parts] of rows) {
    test(`${name} ${args.join(' ')} -> ${expected}`, () => {
      const result = run(name, a, b, args)
      assert.equal(result.value, expected)
      if (parts) assert.deepEqual(result.parts, parts)
    })
  }
}

testShapes([
  ['minimumRotatedRectangle', 'MULTIPOINT ((0 0), (10 0), (10 5), (0 5), (5 2))', '', [], 'POLYGON ((0 0, 0 5, 10 5, 10 0, 0 0))'],
  ['removeRepeatedPoints', 'LINESTRING (0 0, 0 0, 1 1, 1 1, 2 2)', '', ['0'], 'LINESTRING (0 0, 1 1, 2 2)'],
  ['polygonHullSimplify', NOTCH, '', ['1', '0'], BOX],
  ['polygonHullSimplifyMode', NOTCH, '', ['1', '1', '0'], BOX],
  ['extractUniquePoints', 'LINESTRING (0 0, 1 1, 0 0)', '', [], 'MULTIPOINT ((0 0), (1 1))'],
  ['makeValidWithParams', BOWTIE, '', ['0', '0'], 'MULTIPOLYGON (((5 5, 0 0, 0 10, 5 5)), ((5 5, 10 10, 10 0, 5 5)))'],
  ['polygonizeValid', 'MULTILINESTRING ((0 0, 1 0), (1 0, 1 1), (1 1, 0 0))', '', [], 'POLYGON ((1 0, 0 0, 1 1, 1 0))'],
  ['minimumSpanningTree', 'MULTILINESTRING ((0 0, 1 0), (1 0, 1 1), (0 0, 1 1))', '', [],
    'GEOMETRYCOLLECTION (LINESTRING (0 0, 1 0), LINESTRING (1 0, 1 1))'],
  ['disjointSubsetUnion', 'MULTIPOLYGON (((0 0, 2 0, 2 2, 0 2, 0 0)), ((1 0, 3 0, 3 2, 1 2, 1 0)))', '', [],
    'POLYGON ((1 0, 0 0, 0 2, 1 2, 2 2, 3 2, 3 0, 2 0, 1 0))'],
  ['snap', LINE, 'POINT (10 0.5)', ['1'], 'LINESTRING (0 0, 10 0.5)'],
  ['split', LINE, 'POINT (4 0)', [], 'GEOMETRYCOLLECTION (LINESTRING (0 0, 4 0), LINESTRING (4 0, 10 0))'],
  ['subdivideByGrid', 'POLYGON ((0 0, 2 0, 2 2, 0 2, 0 0))', '', ['0', '0', '2', '2', '2', '1', '0'],
    'GEOMETRYCOLLECTION (POLYGON ((0 0, 0 2, 1 2, 1 0, 0 0)), POLYGON ((1 0, 1 2, 2 2, 2 0, 1 0)))'],
  ['interpolateNormalized', LINE, '', ['0.3'], 'POINT (3 0)']
])

testValues([
  ['lineMergeDirected', 'MULTILINESTRING ((0 0, 1 0), (1 0, 2 0), (3 0, 2 0))', '', [],
    'MULTILINESTRING ((0 0, 1 0, 2 0), (3 0, 2 0))'],
  ['lineSubstring', 'LINESTRING (10 0, 0 0)', '', ['0', '0.5'], 'LINESTRING (10 0, 5 0)'],
  ['orientPolygons', 'POLYGON ((0 0, 1 0, 1 1, 0 0))', '', ['0'], 'POLYGON ((0 0, 1 0, 1 1, 0 0))'],
  ['orientPolygons', 'POLYGON ((0 0, 1 0, 1 1, 0 0))', '', ['1'], 'POLYGON ((0 0, 1 1, 1 0, 0 0))'],
  ['polygonizeFull',
    'GEOMETRYCOLLECTION (LINESTRING (0 0, 1 0), LINESTRING (1 0, 1 1), LINESTRING (1 1, 0 0), LINESTRING (0 0, -1 0))', '', [],
    'GEOMETRYCOLLECTION (GEOMETRYCOLLECTION (POLYGON ((1 0, 0 0, 1 1, 1 0))), GEOMETRYCOLLECTION EMPTY, ' +
      'GEOMETRYCOLLECTION (LINESTRING (0 0, -1 0)), GEOMETRYCOLLECTION EMPTY)',
    ['POLYGON ((1 0, 0 0, 1 1, 1 0))', 'LINESTRING (0 0, -1 0)']],
  ['nearestPoints', LINE, 'POINT (3 4)', [], 'LINESTRING (3 0, 3 4)'],
  ['sharedPaths', LINE, 'LINESTRING (8 0, 2 0)', [], 'GEOMETRYCOLLECTION (MULTILINESTRING EMPTY, MULTILINESTRING ((2 0, 8 0)))'],
  ['projectNormalized', LINE, 'POINT (3 4)', [], 0.3],
  ['hasM', 'POINT M (1 2 3)', '', [], true],
  ['hasM', 'POINT (1 2)', '', [], false],
  ['isClosed', LINE, '', [], false],
  ['isRing', 'LINESTRING (0 0, 1 0, 1 1, 0 0)', '', [], true],
  ['equalsIdentical', LINE, LINE, [], true],
  ['equalsIdentical', LINE, 'LINESTRING (10 0, 0 0)', [], false],
  ['isValidReason', BOWTIE, '', [], 'Self-intersection[5 5]'],
  ['isValidReason', LINE, '', [], 'Valid Geometry'],
  ['isValidDetail', BOWTIE, '', ['0'], 'false: Self-intersection', ['POINT (5 5)']],
  ['isValidDetail', LINE, '', ['0'], 'true', []],
  ['isSimpleDetail', 'LINESTRING (0 0, 10 10, 10 0, 0 10)', '', ['1'], 'false', ['POINT (5 5)']],
  ['isSimpleDetail', LINE, '', ['1'], 'true', []],
  ['distanceIndexed', LINE, 'POINT (3 4)', [], 4],
  ['frechetDistanceDensify', LINE, SLOPE, ['0.5'], 2],
  ['hausdorffDistanceDensify', LINE, SLOPE, ['0.5'], 2],
  ['hausdorffDistanceWithPoints', LINE, SLOPE, [], '2', ['LINESTRING (10 0, 10 2)']]
])

test('nearestPoints of an empty geometry reports an error', () => {
  assert.throws(() => run('nearestPoints', LINE, 'POINT EMPTY'))
})

test('spanning tree of lines that all belong to it', () => {
  assert.deepEqual(run('minimumSpanningTree', LINE).parts, [LINE])
})

const LEFT = 'POLYGON ((0 0, 10 0, 10 10, 0 10, 0 0))'
const COVERAGE = `GEOMETRYCOLLECTION (${LEFT}, POLYGON ((10 0, 20 0, 20 10, 10 10, 10 0)))`
const OVERLAPPING = `GEOMETRYCOLLECTION (${LEFT}, POLYGON ((9 0, 20 0, 20 10, 9 10, 9 0)))`

testShapes([
  ['coverageUnion', COVERAGE, '', [], 'POLYGON ((10 0, 0 0, 0 10, 10 10, 20 10, 20 0, 10 0))'],
  ['coverageClean', OVERLAPPING, '', [],
    'GEOMETRYCOLLECTION (POLYGON ((9 0, 0 0, 0 10, 9 10, 10 10, 10 0, 9 0)), POLYGON ((10 10, 20 10, 20 0, 10 0, 10 10)))'],
  ['coverageCleanWithParams', OVERLAPPING, '', ['0', '0', '1'],
    'GEOMETRYCOLLECTION (POLYGON ((9 0, 0 0, 0 10, 9 10, 9 0)), POLYGON ((10 10, 20 10, 20 0, 10 0, 9 0, 9 10, 10 10)))'],
  ['coverageEdges', COVERAGE, '', ['2'], 'MULTILINESTRING ((10 0, 10 10))'],
  ['coverageSimplifyVW', COVERAGE, '', ['1', '0'], COVERAGE]
])

testValues([
  ['coverageIsValid', COVERAGE, '', ['0'], 'true', []],
  ['coverageIsValid', OVERLAPPING, '', ['0'], 'false',
    ['LINESTRING (0 0, 10 0, 10 10, 0 10)', 'LINESTRING (20 10, 9 10, 9 0, 20 0)']]
])

test('coverage operations reject a single polygon instead of crashing', () => {
  for (const name of ['coverageUnion', 'coverageClean', 'coverageCleanWithParams', 'coverageEdges', 'coverageSimplifyVW', 'coverageIsValid']) {
    assert.throws(() => run(name, LEFT), new RegExp(`${name} needs a GEOMETRYCOLLECTION or MULTIPOLYGON`), name)
  }
})

test('coverage operations accept a multi polygon', () => {
  const multi = `MULTIPOLYGON (${LEFT.slice(8)}, ((10 0, 20 0, 20 10, 10 10, 10 0)))`
  for (const name of ['coverageUnion', 'coverageClean', 'coverageCleanWithParams', 'coverageEdges', 'coverageSimplifyVW']) {
    assert.equal(run(name, multi).type, 'wkt', name)
  }
  assert.equal(run('coverageIsValid', multi).value, 'true')
})
