import { choice, flag, float } from './args.js'

const callFunction = ({ fn, geoms, args }) => fn(...geoms, ...args)

const overlapMerge = choice('Overlap Merge', 0, 0, ['Longest Border', 'Max Area', 'Min Area', 'Min Index'])
const edgeType = choice('Edge Type', 0, 0, ['All', 'Exterior', 'Interior'])

const op = (name, result, args = [], run = callFunction) => ({
  name,
  fn: 'GEOS' + name[0].toUpperCase() + name.slice(1),
  inputs: ['A'],
  args,
  result,
  run: (ctx) => {
    // Some of these functions crash inside WASM on a single geometry
    const { GEOS_MULTIPOLYGON, GEOS_GEOMETRYCOLLECTION } = ctx.geos.GEOSGeomTypes
    if (![GEOS_MULTIPOLYGON, GEOS_GEOMETRYCOLLECTION].includes(ctx.geos.GEOSGeomTypeId(ctx.geoms[0]))) {
      throw new Error(`${name} needs a GEOMETRYCOLLECTION or MULTIPOLYGON.`)
    }
    return run(ctx)
  }
})

const cleanWithParams = ({ geos, scope, fn, geoms, args: [snappingDistance, gapMaximumWidth, mergeStrategy] }) => {
  const params = geos.GEOSCoverageCleanParams_create()
  scope.defer(() => geos.GEOSCoverageCleanParams_destroy(params))
  geos.GEOSCoverageCleanParams_setSnappingDistance(params, snappingDistance)
  geos.GEOSCoverageCleanParams_setGapMaximumWidth(params, gapMaximumWidth)
  geos.GEOSCoverageCleanParams_setOverlapMergeStrategy(params, mergeStrategy)
  return fn(...geoms, params)
}

const isValid = ({ scope, fn, geoms, args: [gapWidth] }) => {
  const { ptrs, read } = scope.outPointers(1)
  const valid = fn(...geoms, gapWidth, ...ptrs) === 1
  // GEOS returns an empty geometry for a valid coverage
  const [invalidEdges] = read().map(scope.own)
  return { value: String(valid), shape: invalidEdges && scope.writeWkt(invalidEdges) }
}

export const coverage = [
  op('coverageUnion', 'geometry'),
  op('coverageClean', 'geometry'),
  op('coverageCleanWithParams', 'geometry',
    [float('Snapping Distance', 0), float('Gap Max Width', 0), overlapMerge], cleanWithParams),
  op('coverageEdges', 'geometry', [edgeType]),
  op('coverageSimplifyVW', 'geometry', [float('Tolerance', 1), flag('Preserve Boundary', 0)]),
  op('coverageIsValid', 'detail', [float('Gap Width', 0)], isValid)
]
