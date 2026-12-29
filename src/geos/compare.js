import { withScope } from './memory.js'

// Same limits as the JTS BufferResultMatcher
const MAX_RELATIVE_AREA_DIFFERENCE = 1e-3
const MAX_HAUSDORFF_DISTANCE_FACTOR = 100
const MIN_DISTANCE_TOLERANCE = 1e-8

// Same as GeometrySnapper::snapPrecisionFactor in GEOS
const UNION_TOLERANCE_FACTOR = 1e-9

// Same limit as checkResult(double) in the XMLTester of GEOS
const MAX_RELATIVE_DIFFERENCE = 1e-3

const compareBuffers = (geos, scope, actual, expected, distance) => {
  const isActualEmpty = geos.GEOSisEmpty(actual) === 1
  const isExpectedEmpty = geos.GEOSisEmpty(expected) === 1
  if (isActualEmpty || isExpectedEmpty) return isActualEmpty && isExpectedEmpty

  const readDouble = (call) => {
    const ptr = scope.alloc(8)
    call(ptr)
    return geos.Module.getValue(ptr, 'double')
  }
  const expectedArea = readDouble(ptr => geos.GEOSArea(expected, ptr))
  const difference = scope.own(geos.GEOSSymDifference(actual, expected))
  const differenceArea = readDouble(ptr => geos.GEOSArea(difference, ptr))
  if (expectedArea > 0 && differenceArea / expectedArea > MAX_RELATIVE_AREA_DIFFERENCE) return false

  const boundaries = [actual, expected].map(geom => scope.own(geos.GEOSBoundary(geom)))
  const boundaryDistance = readDouble(ptr => geos.GEOSHausdorffDistance(...boundaries, ptr))
  return boundaryDistance <= Math.max(Math.abs(distance) / MAX_HAUSDORFF_DISTANCE_FACTOR, MIN_DISTANCE_TOLERANCE)
}

const isEmpty = (geos, geom) => geos.GEOSisEmpty(geom) === 1

/**
 * Same rule as checkUnionResult in the XMLTester of GEOS: lines may be split
 * differently, and coordinates may differ by a small part of the extent.
 */
const compareUnions = (geos, scope, actual, expected) => {
  if (isEmpty(geos, actual) || isEmpty(geos, expected)) return false
  if (geos.GEOSEquals(actual, expected) === 1) return true
  const { ptrs, read } = scope.outDoubles(4)
  geos.GEOSGeom_getExtent(expected, ...ptrs)
  const [xMin, yMin, xMax, yMax] = read()
  const tolerance = Math.min(xMax - xMin, yMax - yMin) * UNION_TOLERANCE_FACTOR
  return geos.GEOSEqualsExact(actual, expected, tolerance) === 1
}

const compareGeometries = (geos, value, expected, { tolerance, matcher, distance }) =>
  withScope(geos, (scope) => {
    // These are private copies, so normalizing does not affect what is displayed
    const geoms = [value, expected].map(scope.readGeom)
    if (matcher === 'BufferResultMatcher') return compareBuffers(geos, scope, ...geoms, distance)
    geoms.forEach(geom => geos.GEOSNormalize(geom))
    if (geos.GEOSEqualsExact(...geoms, tolerance) === 1) return true
    if (scope.writeWkt(geoms[0]) === scope.writeWkt(geoms[1])) return true
    return matcher === 'UnionResultMatcher' && compareUnions(geos, scope, ...geoms)
  })

/** Tells whether a `compute` result matches the expected value of a test. */
export const compareResult = (geos, { type, value }, expected, { tolerance = 0, matcher = null, distance = 0 } = {}) => {
  switch (type) {
    case 'wkt':
      return compareGeometries(geos, value, expected, { tolerance, matcher, distance })
    case 'float': {
      const number = Number(expected)
      // JTS writes Double.MAX_VALUE where GEOS returns infinity
      if (value === Infinity) return number >= Number.MAX_VALUE
      if (matcher === 'MaxValueMatcher') return expected.trim() !== '' && value <= number
      if (matcher === 'RelativeResultMatcher') {
        return Math.abs(value - number) <= Math.abs(number) * MAX_RELATIVE_DIFFERENCE
      }
      return Math.abs(value - number) <= tolerance
    }
    default:
      return String(value).toLowerCase() === expected.trim().toLowerCase()
  }
}
