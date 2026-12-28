import { float, int } from './args.js'

const op = (name, args = []) => ({
  name: `cluster${name}`, fn: `GEOSCluster${name}`, inputs: ['A'], args, result: 'clusters'
})

const distance = float('Distance', 10)

export const cluster = [
  op('DBSCAN', [float('Eps', 10), int('Min Points', 2, 1)]),
  op('EnvelopeDistance', [distance]),
  op('EnvelopeIntersects'),
  op('GeometryDistance', [distance]),
  op('GeometryIntersects')
]
