import { findOperation } from '../operations/index.js'
import { displayParts } from './display.js'
import { withScope } from './memory.js'

const parseArg = ({ label, type, default: defaultValue, min, max }, text = defaultValue) => {
  if (type === 'string') return String(text)
  const value = Number(text)
  if (String(text).trim() === '' || isNaN(value)) throw new Error(`${label} must be a number.`)
  if (type === 'int' && !Number.isInteger(value)) throw new Error(`${label} must be an integer.`)
  if (max === undefined && value < min) throw new Error(`${label} must be at least ${min}.`)
  if (value < min || value > max) throw new Error(`${label} must be between ${min} and ${max}.`)
  return value
}

const readGeometry = ({ geos, scope }, text, precision) => {
  const geom = scope.readGeom(text)
  if (precision?.type !== 'FIXED') return geom
  if (!(precision.scale > 0)) throw new Error('Scale must be a positive number.')
  // Only round the coordinates: the other modes also repair invalid input
  return scope.own(geos.GEOSGeom_setPrecision(geom, 1 / precision.scale, geos.GEOSPrecisionRules.GEOS_PREC_NO_TOPO))
}

const callFunction = ({ fn, geoms, args }) => fn(...geoms, ...args)

const readClusters = ({ geos, scope, geoms: [geom] }, info) => {
  scope.defer(() => geos.GEOSClusterInfo_destroy(info))
  const ids = geos.GEOSClusterInfo_getClustersForInputs(info)
  scope.defer(() => geos.GEOSFree(ids))
  const clusters = Array.from({ length: geos.GEOSGetNumGeometries(geom) }, (_, i) => ({
    parts: displayParts(geos, scope.writeWkt(geos.GEOSGetGeometryN(geom, i))),
    // 32-bit integers, -1 for members outside of all clusters
    cluster: geos.Module.getValue(ids + i * 4, 'i32')
  }))
  const list = clusters.map(({ cluster }) => cluster).join(', ')
  return { type: 'string', value: `clusters: ${geos.GEOSClusterInfo_getNumClusters(info)}\n[${list}]`, clusters }
}

// Each reader calls the operation and turns what GEOS returns into a typed value
const readers = {
  geometry: (ctx, call) => {
    const geom = ctx.scope.own(call(ctx))
    if (!geom) throw new Error('GEOS returned no geometry.')
    return { type: 'wkt', value: ctx.scope.writeWkt(geom) }
  },
  // Modifies its first geometry instead of returning a new one
  inPlace: (ctx, call) => {
    call(ctx)
    return { type: 'wkt', value: ctx.scope.writeWkt(ctx.geoms[0]) }
  },
  boolean: (ctx, call) => ({ type: 'boolean', value: call(ctx) === 1 }),
  float: (ctx, call) => ({ type: 'float', value: call(ctx) }),
  // Writes a double to a pointer passed as the last argument
  floatOut: (ctx, call) => {
    const { ptrs, read } = ctx.scope.outDoubles(1)
    call({ ...ctx, args: [...ctx.args, ...ptrs] })
    return { type: 'float', value: read()[0] }
  },
  string: (ctx, call) => ({ type: 'string', value: ctx.scope.takeString(call(ctx)) }),
  // `run` returns a value, a string unless it sets `type`, with the WKT to draw and a note
  detail: (ctx, call) => ({ type: 'string', ...call(ctx) }),
  clusters: (ctx, call) => readClusters(ctx, call(ctx))
}

/**
 * Runs one GEOS operation. Throws an Error on invalid input or a GEOS failure.
 * @param {object} geos
 * @param {{ name: string, a: string, b?: string, args?: string[], precision?: { type: string, scale?: number } }} request
 *   `a` and `b` are WKT or WKB in hexadecimal digits.
 * @returns {{ type: 'wkt'|'boolean'|'float'|'string', value: string|boolean|number, parts: string[],
 *   note?: string, clusters?: { parts: string[], cluster: number }[] }}
 *   `parts` are the geometries to draw, as WKT. Clustering returns `clusters` instead.
 *   `note` explains the value and is not compared.
 */
export const compute = (geos, { name, a, b, args = [], precision }) => {
  const operation = findOperation(name)
  if (!operation) throw new Error(`"${name}" operation not supported.`)

  const texts = { A: a, B: b }
  for (const input of operation.inputs) {
    if (!texts[input]?.trim()) throw new Error(`${operation.name} needs Geometry ${input}.`)
  }
  const values = operation.args.map((arg, i) => parseArg(arg, args[i]))

  return withScope(geos, (scope) => {
    const geoms = operation.inputs.map(input => readGeometry({ geos, scope }, texts[input], precision))
    const ctx = { geos, scope, fn: geos[operation.fn], geoms, args: values }
    const { type, value, note, shape, clusters } = readers[operation.result](ctx, operation.run ?? callFunction)
    const drawn = type === 'wkt' ? value : shape
    return { type, value, parts: drawn ? displayParts(geos, drawn) : [], ...(note && { note }), ...(clusters && { clusters }) }
  })
}
