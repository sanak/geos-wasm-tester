import { float, string } from './args.js'

/** Prepares the first geometry before calling the function. */
const callPrepared = ({ geos, scope, fn, geoms: [first, ...others], args }) => {
  const prepared = geos.GEOSPrepare(first)
  // Released before `first`, which it refers to
  scope.defer(() => geos.GEOSPreparedGeom_destroy(prepared))
  return fn(prepared, ...others, ...args)
}

const op = (name, result, { inputs = ['A', 'B'], args = [], run = callPrepared } = {}) => ({
  name: `prepared${name}`, fn: `GEOSPrepared${name}`, inputs, args, result, run
})

const xy = { inputs: ['A'], args: [float('X', 0), float('Y', 0)] }

const relatePattern = (ctx) => callPrepared({ ...ctx, args: [ctx.scope.cstr(ctx.args[0])] })

const nearestPoints = (ctx) => {
  const sequence = callPrepared(ctx)
  if (!sequence) throw new Error('There are no nearest points.')
  // The line takes ownership of the sequence
  return ctx.geos.GEOSGeom_createLineString(sequence)
}

export const prepared = [
  op('Contains', 'boolean'),
  op('ContainsProperly', 'boolean'),
  op('ContainsXY', 'boolean', xy),
  op('CoveredBy', 'boolean'),
  op('Covers', 'boolean'),
  op('Crosses', 'boolean'),
  op('Disjoint', 'boolean'),
  op('Intersects', 'boolean'),
  op('IntersectsXY', 'boolean', xy),
  op('Overlaps', 'boolean'),
  op('Touches', 'boolean'),
  op('Within', 'boolean'),
  op('Relate', 'string'),
  op('RelatePattern', 'boolean', { args: [string('Pattern', 'FFFFFFFFF')], run: relatePattern }),
  op('Distance', 'floatOut'),
  op('DistanceWithin', 'boolean', { args: [float('Distance', 0.00001)] }),
  op('NearestPoints', 'geometry', { run: nearestPoints })
]
