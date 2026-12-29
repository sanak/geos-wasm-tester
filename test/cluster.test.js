import test from 'node:test'
import assert from 'node:assert/strict'
import { run } from './helpers.js'

const POINTS = 'MULTIPOINT ((0 0), (1 1), (50 50), (51 50), (200 200))'
const SHAPES = 'GEOMETRYCOLLECTION (LINESTRING (0 0, 2 2), LINESTRING (0 2, 2 0), POINT (9 9), POINT (2 1.5))'

for (const [name, a, args, expected] of [
  ['clusterDBSCAN', POINTS, ['5', '2'], 'clusters: 2\n[0, 0, 1, 1, -1]'],
  ['clusterEnvelopeDistance', POINTS, ['5'], 'clusters: 3\n[0, 0, 1, 1, 2]'],
  ['clusterGeometryDistance', POINTS, ['5'], 'clusters: 3\n[0, 0, 1, 1, 2]'],
  ['clusterEnvelopeIntersects', SHAPES, [], 'clusters: 2\n[0, 0, 1, 0]'],
  ['clusterGeometryIntersects', SHAPES, [], 'clusters: 3\n[0, 0, 1, 2]']
]) {
  test(name, () => {
    const result = run(name, a, '', args)
    assert.equal(result.type, 'string')
    assert.equal(result.value, expected)
    assert.deepEqual(result.parts, [])
  })
}

test('returns each member with its cluster', () => {
  const { clusters } = run('clusterDBSCAN', POINTS, '', ['5', '2'])
  assert.equal(clusters.length, 5)
  assert.deepEqual(clusters[0], { parts: ['POINT (0 0)'], cluster: 0 })
  assert.deepEqual(clusters[4], { parts: ['POINT (200 200)'], cluster: -1 })
})

test('clusters a single geometry', () => {
  assert.equal(run('clusterGeometryIntersects', 'POINT (0 0)').value, 'clusters: 1\n[0]')
})

test('handles empty members and empty input', () => {
  assert.deepEqual(run('clusterGeometryIntersects', 'GEOMETRYCOLLECTION (POINT (0 0), POINT EMPTY)').clusters[1].parts, [])
  assert.match(run('clusterGeometryIntersects', 'GEOMETRYCOLLECTION EMPTY').value, /^clusters: 0\n\[\]$/)
})
