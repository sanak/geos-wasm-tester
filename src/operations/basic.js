import { flag, float, int, string } from './args.js'

const A = ['A']
const AB = ['A', 'B']

const op = (name, inputs, result, args = [], extra = {}) => ({
  name, fn: 'GEOS' + name[0].toUpperCase() + name.slice(1), inputs, args, result, ...extra
})

const quadrantSegments = int('Quadrant Segs', 8)
const endCapStyle = int('End Cap Style', 1, 1, 3)
const joinStyle = int('Join Style', 1, 1, 3)
const mitreLimit = float('Mitre Limit', 10)
const gridSize = float('Grid Size', '0.0')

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

/** Calls a function that takes an array of geometries with the members of A. */
const withMembers = ({ geos, scope, fn, geoms: [geom] }) => {
  const members = Array.from({ length: geos.GEOSGetNumGeometries(geom) }, (_, i) => geos.GEOSGetGeometryN(geom, i))
  return fn(scope.pointers(members), members.length)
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
  op('setPrecision', A, 'geometry', [float('Precision', 0.1), int('Flags', 2, 0, 2)], { fn: 'GEOSGeom_setPrecision' }),
  op('reverse', A, 'geometry')
]

export const metric = [
  op('area', A, 'floatOut'),
  op('length', A, 'floatOut')
]

export const validity = [
  op('isSimple', A, 'boolean', [], { fn: 'GEOSisSimple' }),
  op('isValid', A, 'boolean', [], { fn: 'GEOSisValid' }),
  op('makeValid', A, 'geometry')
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
  op('concaveHullOfPolygons', A, 'geometry', [float('Length Ratio', 0), flag('isTight', 1), flag('Allow Holes', 1)]),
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
  op('topologyPreserveSimplify', A, 'geometry', [float('Tolerance', 10)])
]

export const distance = [
  op('distance', AB, 'floatOut'),
  op('distanceWithin', AB, 'boolean', [float('Distance', 0.00001)]),
  op('frechetDistance', AB, 'floatOut'),
  op('hausdorffDistance', AB, 'floatOut')
]

export const relationship = [
  ...['contains', 'coveredBy', 'covers', 'crosses', 'disjoint', 'equals'].map(name => op(name, AB, 'boolean')),
  op('equalsExact', AB, 'boolean', [float('Tolerance', 0.00001)]),
  ...['intersects', 'overlaps', 'touches', 'within'].map(name => op(name, AB, 'boolean')),
  op('relate', AB, 'string'),
  op('relatePattern', AB, 'boolean', [string('Pattern', 'FFFFFFFFF')], {
    run: ({ scope, fn, geoms, args: [pattern] }) => fn(...geoms, scope.cstr(pattern))
  }),
  op('relateBoundaryNodeRule', AB, 'string', [int('Boundary Node Rule', 1, 1, 4)])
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
  // Fixed in the next stage: ignores the grid size
  op('unaryUnionPrec', A, 'geometry', [gridSize], { run: ({ fn, geoms }) => fn(...geoms, NaN) }),
  op('node', A, 'geometry'),
  // Fixed in the next stage: takes a geometry instead of a rectangle
  op('clipByRect', AB, 'geometry')
]

export const linearReferencing = [
  op('interpolate', A, 'geometry', [float('Distance', 10)]),
  // Fixed in the next stage: returns a distance, not a boolean
  op('project', AB, 'boolean')
]
