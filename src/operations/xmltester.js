/** Operations of the GEOS XMLTester that are not in the C API, built from functions that are. */

const areaOf = ({ geos, scope }, geom) => {
  const { ptrs, read } = scope.outDoubles(1)
  geos.GEOSArea(geom, ...ptrs)
  return read()[0]
}

/** Overlays A and B in all ways and measures the results. */
const overlayAreas = (ctx) => {
  const { geos, scope, fn, geoms: [a, b] } = ctx
  const overlay = (call, ...geoms) => {
    const geom = scope.own(call(...geoms))
    if (!geom) throw new Error('GEOS returned no geometry.')
    return geom
  }
  const union = overlay(fn, a, b)
  const areas = {
    a: areaOf(ctx, a),
    b: areaOf(ctx, b),
    union: areaOf(ctx, union),
    intersection: areaOf(ctx, overlay(geos.GEOSIntersection, a, b)),
    onlyA: areaOf(ctx, overlay(geos.GEOSDifference, a, b)),
    onlyB: areaOf(ctx, overlay(geos.GEOSDifference, b, a)),
    symDifference: areaOf(ctx, overlay(geos.GEOSSymDifference, a, b))
  }
  return { areas, shape: scope.writeWkt(union) }
}

// What the areas must add up to, and by how much they do not. Calculated in the same order
// as in the XMLTester: some tests allow so little that rounding decides
const identities = [
  ['A = (A ∩ B) + (A - B)', ({ a, intersection, onlyA }) => a - intersection - onlyA],
  ['B = (A ∩ B) + (B - A)', ({ b, intersection, onlyB }) => b - intersection - onlyB],
  ['(A ^ B) = (A - B) + (B - A)', ({ symDifference, onlyA, onlyB }) => onlyA + onlyB - symDifference],
  ['(A ∪ B) = (A ∩ B) + (A ^ B)', ({ union, intersection, symDifference }) => intersection + symDifference - union]
]
// The XMLTester checks this one only in overlayAreaTest
const unionOfParts = ['(A ∪ B) = (A ∩ B) + (A - B) + (B - A)',
  ({ union, intersection, onlyA, onlyB }) => union - intersection - onlyA - onlyB]

const largestError = (areas, identities) => identities
  .map(([identity, difference]) => ({ identity, error: Math.abs(difference(areas)) }))
  .reduce((max, item) => item.error > max.error ? item : max)

// Same limit as the XMLTester, relative to the area of A and B
const MAX_RELATIVE_ERROR = 1e-6

const overlayAreaTest = (ctx) => {
  const { areas, shape } = overlayAreas(ctx)
  // As in the XMLTester, there is nothing to check unless both have an area
  if (areas.a === 0 || areas.b === 0) return { type: 'boolean', value: true, note: 'not checked: A or B has no area', shape }
  const { identity, error } = largestError(areas, [...identities, unionOfParts])
  const relativeError = error / (areas.a + areas.b)
  const note = `largest relative error: ${relativeError}${error > 0 ? `\n${identity}` : ''}`
  return { type: 'boolean', value: relativeError < MAX_RELATIVE_ERROR, note, shape }
}

const areaTest = (ctx) => {
  const { areas, shape } = overlayAreas(ctx)
  const { identity, error } = largestError(areas, identities)
  return { type: 'float', value: error, ...(error > 0 && { note: identity }), shape }
}

const measureUnion = (measure) => ({ geos, scope, fn, geoms }) => {
  const union = scope.own(fn(...geoms))
  if (!union) throw new Error('GEOS returned no geometry.')
  const { ptrs, read } = scope.outDoubles(1)
  geos[measure](union, ...ptrs)
  return { type: 'float', value: read()[0], shape: scope.writeWkt(union) }
}

const op = (name, fn, inputs, run) => ({ name, fn, inputs, args: [], result: 'detail', run })

export const xmlTester = [
  op('overlayAreaTest', 'GEOSUnion', ['A', 'B'], overlayAreaTest),
  op('areaTest', 'GEOSUnion', ['A', 'B'], areaTest),
  op('unionArea', 'GEOSUnaryUnion', ['A'], measureUnion('GEOSArea')),
  op('unionLength', 'GEOSUnaryUnion', ['A'], measureUnion('GEOSLength'))
]
