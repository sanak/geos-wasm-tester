import { choice, flag, float, int, string } from './args.js'

const A = ['A']
const AB = ['A', 'B']

const op = (name, inputs, result, args = [], extra = {}) => ({
  name, fn: 'GEOS' + name[0].toUpperCase() + name.slice(1), inputs, args, result, ...extra
})

const quadrantSegments = int('Quadrant Segs', 8)
const endCapStyle = choice('End Cap Style', 1, 1, ['Round', 'Flat', 'Square'])
const joinStyle = choice('Join Style', 1, 1, ['Round', 'Mitre', 'Bevel'])
const precisionFlags = choice('Flags', 2, 0, ['Valid Output', 'No Topology', 'Keep Collapsed'])
const makeValidMethod = choice('Method', 0, 0, ['Linework', 'Structure'])
const hullMode = choice('Mode', 1, 1, ['Vertex Ratio', 'Area Ratio'])
const boundaryNodeRule = choice('Boundary Node Rule', 1, 1,
  ['Mod2 (OGC)', 'Endpoint', 'Multivalent Endpoint', 'Monovalent Endpoint'])
const mitreLimit = float('Mitre Limit', 10)
const gridSize = float('Grid Size', '0.0')
const densifyFraction = float('Densify Fraction', 0.5, 0, 1)

const bufferWithParams = ({ geos, scope, fn, geoms, args }) => {
  const [width, segments, endCap, join, limit, isSingleSided] = args
  const params = geos.GEOSBufferParams_create()
  scope.defer(() => geos.GEOSBufferParams_destroy(params))
  geos.GEOSBufferParams_setQuadrantSegments(params, segments)
  geos.GEOSBufferParams_setEndCapStyle(params, endCap)
  geos.GEOSBufferParams_setJoinStyle(params, join)
  geos.GEOSBufferParams_setMitreLimit(params, limit)
  geos.GEOSBufferParams_setSingleSided(params, isSingleSided)
  return fn(geoms[0], params, width)
}

const membersOf = (geos, geom) =>
  Array.from({ length: geos.GEOSGetNumGeometries(geom) }, (_, i) => geos.GEOSGetGeometryN(geom, i))

/** Calls a function that takes an array of geometries with the members of A. */
const withMembers = ({ geos, scope, fn, geoms: [geom] }) => {
  const members = membersOf(geos, geom)
  return fn(scope.pointers(members), members.length)
}

const makeValidWithParams = ({ geos, scope, fn, geoms, args: [method, keepCollapsed] }) => {
  const params = geos.GEOSMakeValidParams_create()
  scope.defer(() => geos.GEOSMakeValidParams_destroy(params))
  geos.GEOSMakeValidParams_setMethod(params, method)
  geos.GEOSMakeValidParams_setKeepCollapsed(params, keepCollapsed)
  return fn(...geoms, params)
}

// Shows polygons, cuts, dangles and invalid rings, in this order
const polygonizeFull = ({ scope, fn, geoms }) => {
  const { ptrs, read } = scope.outPointers(3)
  const polygons = scope.own(fn(...geoms, ...ptrs))
  const parts = [polygons, ...read().map(scope.own)]
  return scope.readGeom(`GEOMETRYCOLLECTION (${parts.map(scope.writeWkt).join(', ')})`)
}

const collectionOf = (scope, geoms) => geoms.length > 0
  ? `GEOMETRYCOLLECTION (${geoms.map(scope.writeWkt).join(', ')})`
  : 'GEOMETRYCOLLECTION EMPTY'

const minimumSpanningTree = (ctx) => {
  const { geos, scope, geoms: [geom] } = ctx
  // One number per line, 0 when the line is not in the tree
  const components = withMembers(ctx)
  scope.defer(() => geos.GEOSFree(components))
  const edges = membersOf(geos, geom).filter((_, i) => geos.readPointer(components + i * geos.pointerSize) > 0)
  return scope.readGeom(collectionOf(scope, edges))
}

const nearestPoints = ({ geos, fn, geoms }) => {
  const sequence = fn(...geoms)
  if (!sequence) throw new Error('There are no nearest points.')
  // The line takes ownership of the sequence
  return geos.GEOSGeom_createLineString(sequence)
}

const isValidDetail = ({ scope, fn, geoms, args: [flags] }) => {
  const { ptrs, read } = scope.outPointers(2)
  const isValid = fn(...geoms, flags, ...ptrs) === 1
  const [reasonPtr, location] = read()
  const reason = scope.takeString(reasonPtr)
  scope.own(location)
  return isValid ? { value: 'true' } : { value: `false: ${reason}`, shape: location && scope.writeWkt(location) }
}

const isSimpleDetail = ({ scope, fn, geoms, args: [findAll] }) => {
  const { ptrs, read } = scope.outPointers(1)
  const isSimple = fn(...geoms, findAll, ...ptrs) === 1
  const [locations] = read().map(scope.own)
  return { value: String(isSimple), shape: locations && scope.writeWkt(locations) }
}

const hausdorffDistanceWithPoints = ({ scope, fn, geoms }) => {
  const { ptrs, read } = scope.outDoubles(5)
  fn(...geoms, ...ptrs)
  const [distance, x1, y1, x2, y2] = read()
  return { value: String(distance), shape: `LINESTRING (${x1} ${y1}, ${x2} ${y2})` }
}

export const geometry = [
  op('clone', A, 'geometry', [], { fn: 'GEOSGeom_clone' }),
  op('envelope', A, 'geometry'),
  op('hasZ', A, 'boolean'),
  op('isEmpty', A, 'boolean', [], { fn: 'GEOSisEmpty' }),
  op('lineMerge', A, 'geometry'),
  op('normalize', A, 'inPlace'),
  op('minimumClearance', A, 'floatOut'),
  op('minimumClearanceLine', A, 'geometry'),
  op('setPrecision', A, 'geometry', [float('Precision', 0.1), precisionFlags], { fn: 'GEOSGeom_setPrecision' }),
  op('reverse', A, 'geometry'),
  op('removeRepeatedPoints', A, 'geometry', [float('Tolerance', 0)]),
  op('extractUniquePoints', A, 'geometry', [], { fn: 'GEOSGeom_extractUniquePoints' }),
  op('orientPolygons', A, 'inPlace', [flag('Exterior CW', 0)]),
  op('lineMergeDirected', A, 'geometry'),
  op('hasM', A, 'boolean'),
  op('isClosed', A, 'boolean', [], { fn: 'GEOSisClosed' }),
  op('isRing', A, 'boolean', [], { fn: 'GEOSisRing' })
]

export const metric = [
  op('area', A, 'floatOut'),
  op('length', A, 'floatOut')
]

export const validity = [
  op('isSimple', A, 'boolean', [], { fn: 'GEOSisSimple' }),
  op('isValid', A, 'boolean', [], { fn: 'GEOSisValid' }),
  op('makeValid', A, 'geometry'),
  op('makeValidWithParams', A, 'geometry', [makeValidMethod, flag('Keep Collapsed', 0)], { run: makeValidWithParams }),
  op('isValidReason', A, 'string', [], { fn: 'GEOSisValidReason' }),
  op('isValidDetail', A, 'detail', [flag('Allow Ring Forming Hole', 0)], { fn: 'GEOSisValidDetail', run: isValidDetail }),
  op('isSimpleDetail', A, 'detail', [flag('Find All', 1)], { fn: 'GEOSisSimpleDetail', run: isSimpleDetail })
]

export const construction = [
  op('boundary', A, 'geometry'),
  op('buffer', A, 'geometry', [float('Width', 10), quadrantSegments]),
  op('bufferWithStyle', A, 'geometry', [float('Width', 10), quadrantSegments, endCapStyle, joinStyle, mitreLimit]),
  op('bufferWithParams', A, 'geometry',
    [float('Width', 10), quadrantSegments, endCapStyle, joinStyle, mitreLimit, flag('Single Sided', 0)],
    { run: bufferWithParams }),
  op('offsetCurve', A, 'geometry', [float('Width', 10), quadrantSegments, joinStyle, mitreLimit]),
  op('singleSidedBuffer', A, 'geometry',
    [float('Width', 10), quadrantSegments, joinStyle, mitreLimit, flag('Left Side', 0)]),
  op('getCentroid', A, 'geometry'),
  op('convexHull', A, 'geometry'),
  op('concaveHull', A, 'geometry', [float('Ratio', 0), flag('Allow Holes', 1)]),
  op('concaveHullByLength', A, 'geometry', [float('Length', 0), flag('Allow Holes', 1)]),
  op('concaveHullOfPolygons', A, 'geometry', [float('Length Ratio', 0), flag('Is Tight', 1), flag('Allow Holes', 1)]),
  op('densify', A, 'geometry', [float('Tolerance', 10)]),
  op('pointOnSurface', A, 'geometry'),
  op('largestEmptyCircle', AB, 'geometry', [float('Tolerance', 0.00001)]),
  op('maximumInscribedCircle', A, 'geometry', [float('Tolerance', 10)]),
  op('minimumBoundingCircle', A, 'geometry', [], { run: ({ fn, geoms }) => fn(...geoms, 0, 0) }),
  op('minimumWidth', A, 'geometry'),
  op('delaunayTriangulation', A, 'geometry', [], { run: ({ fn, geoms }) => fn(...geoms, 0, 0) }),
  op('constrainedDelaunayTriangulation', A, 'geometry'),
  op('voronoiDiagram', A, 'geometry', [], { run: ({ fn, geoms }) => fn(...geoms, 0, 0, 0) }),
  op('polygonize', A, 'geometry', [], { run: withMembers }),
  op('buildArea', A, 'geometry'),
  op('simplify', A, 'geometry', [float('Tolerance', 10)]),
  op('topologyPreserveSimplify', A, 'geometry', [float('Tolerance', 10)]),
  op('minimumRotatedRectangle', A, 'geometry'),
  op('polygonHullSimplify', A, 'geometry', [flag('Is Outer', 1), float('Vertex Fraction', 0.5, 0, 1)]),
  op('polygonHullSimplifyMode', A, 'geometry', [flag('Is Outer', 1), hullMode, float('Parameter', 0.5)]),
  op('polygonizeValid', A, 'geometry', [], { fn: 'GEOSPolygonize_valid', run: withMembers }),
  op('polygonizeFull', A, 'geometry', [], { fn: 'GEOSPolygonize_full', run: polygonizeFull }),
  op('minimumSpanningTree', A, 'geometry', [], { run: minimumSpanningTree })
]

export const distance = [
  op('distance', AB, 'floatOut'),
  op('distanceWithin', AB, 'boolean', [float('Distance', 0.00001)]),
  op('frechetDistance', AB, 'floatOut'),
  op('hausdorffDistance', AB, 'floatOut'),
  op('distanceIndexed', AB, 'floatOut'),
  op('frechetDistanceDensify', AB, 'floatOut', [densifyFraction]),
  op('hausdorffDistanceDensify', AB, 'floatOut', [densifyFraction]),
  op('hausdorffDistanceWithPoints', AB, 'detail', [], { run: hausdorffDistanceWithPoints }),
  op('nearestPoints', AB, 'geometry', [], { run: nearestPoints })
]

export const relationship = [
  ...['contains', 'coveredBy', 'covers', 'crosses', 'disjoint', 'equals'].map(name => op(name, AB, 'boolean')),
  op('equalsExact', AB, 'boolean', [float('Tolerance', 0.00001)]),
  ...['intersects', 'overlaps', 'touches', 'within'].map(name => op(name, AB, 'boolean')),
  op('relate', AB, 'string'),
  op('relatePattern', AB, 'boolean', [string('Pattern', 'FFFFFFFFF')], {
    run: ({ scope, fn, geoms, args: [pattern] }) => fn(...geoms, scope.cstr(pattern))
  }),
  op('relateBoundaryNodeRule', AB, 'string', [boundaryNodeRule]),
  op('equalsIdentical', AB, 'boolean')
]

export const overlay = [
  op('difference', AB, 'geometry'),
  op('intersection', AB, 'geometry'),
  op('symDifference', AB, 'geometry'),
  op('unaryUnion', A, 'geometry'),
  op('union', AB, 'geometry'),
  op('differencePrec', AB, 'geometry', [gridSize]),
  op('intersectionPrec', AB, 'geometry', [gridSize]),
  op('symDifferencePrec', AB, 'geometry', [gridSize]),
  op('unionPrec', AB, 'geometry', [gridSize]),
  op('unaryUnionPrec', A, 'geometry', [gridSize]),
  op('node', A, 'geometry'),
  op('clipByRect', A, 'geometry', [float('X Min', 0), float('Y Min', 0), float('X Max', 100), float('Y Max', 100)]),
  op('disjointSubsetUnion', A, 'geometry'),
  op('sharedPaths', AB, 'geometry'),
  op('snap', AB, 'geometry', [float('Tolerance', 1)]),
  op('split', AB, 'geometry'),
  op('subdivideByGrid', A, 'geometry', [
    float('X Min', 0), float('Y Min', 0), float('X Max', 100), float('Y Max', 100),
    int('NX', 2, 1), int('NY', 2, 1), flag('Include Exterior', 0)
  ])
]

export const linearReferencing = [
  op('interpolate', A, 'geometry', [float('Distance', 10)]),
  op('project', AB, 'float'),
  op('interpolateNormalized', A, 'geometry', [float('Proportion', 0.5, 0, 1)]),
  op('projectNormalized', AB, 'float'),
  op('lineSubstring', A, 'geometry', [float('Start Fraction', 0, 0, 1), float('End Fraction', 1, 0, 1)])
]
