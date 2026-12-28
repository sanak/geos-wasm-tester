import { withScope } from './memory.js'

const fnNames = {
  clone: 'GEOSGeom_clone',
  setprecision: 'GEOSGeom_setPrecision',
  isempty: 'GEOSisEmpty',
  issimple: 'GEOSisSimple',
  isvalid: 'GEOSisValid',
  polygonizevalid: 'GEOSPolygonize_valid'
}

const findFunction = (geos, name) => {
  const key = name.toLowerCase()
  if (fnNames[key]) return geos[fnNames[key]]
  const found = Object.keys(geos).find(k => k.toLowerCase() === `geos${key}`)
  return found && geos[found]
}

/**
 * Runs one GEOS operation. Throws an Error on invalid input or a GEOS failure.
 * @param {object} geos
 * @param {{ name: string, a: string, b?: string, args?: string[], precision?: { type: string, scale?: number } }} request
 * @returns {{ type: 'wkt'|'boolean'|'float'|'string', value: string|boolean|number }}
 */
export const compute = (geos, { name, a, b, args = [], precision }) => withScope(geos, (scope) => {
  const read = (wkt, label) => {
    if (!wkt) throw new Error(`"${name}" operation needs Geometry ${label}.`)
    const geom = scope.readWkt(wkt)
    if (precision?.type !== 'FIXED' || isNaN(precision.scale)) return geom
    return scope.own(geos.GEOSGeom_setPrecision(geom, Number(precision.scale), 0))
  }
  const num = (idx, type, min, max) => {
    const value = type === 'int' ? parseInt(args[idx]) : parseFloat(args[idx])
    if (min !== undefined && (value < min || value > max)) {
      throw new Error(`Argument ${idx + 1} value must be ${min}-${max}.`)
    }
    return value
  }

  const wkt = (geom) => {
    if (!geom) throw new Error(`"${name}" operation returned no geometry.`)
    return { type: 'wkt', value: scope.writeWkt(scope.own(geom)) }
  }
  const boolean = (value) => ({ type: 'boolean', value: value === 1 })
  const string = (ptr) => ({ type: 'string', value: scope.takeString(ptr) })
  const floatOut = (call) => {
    const ptr = scope.alloc(8)
    call(ptr)
    return { type: 'float', value: geos.Module.getValue(ptr, 'double') }
  }

  const fn = findFunction(geos, name)
  const A = () => read(a, 'A')
  const B = () => read(b, 'B')

  switch (name.toLowerCase()) {
    case 'clone':
    case 'envelope':
    case 'linemerge':
    case 'minimumclearanceline':
    case 'reverse':
    case 'makevalid':
    case 'boundary':
    case 'getcentroid':
    case 'convexhull':
    case 'pointonsurface':
    case 'minimumboundingcircle':
    case 'minimumwidth':
    case 'delaunaytriangulation':
    case 'constraineddelaunaytriangulation':
    case 'voronoidiagram':
    case 'buildarea':
    case 'unaryunion':
    case 'node':
      return wkt(fn(A()))
    case 'polygonize': {
      const geom = A()
      const geoms = geos.GEOSGeomTypeId(geom) >= 4
        ? Array.from({ length: geos.GEOSGetNumGeometries(geom) }, (_, i) => geos.GEOSGetGeometryN(geom, i))
        : [geom]
      return wkt(fn(scope.pointers(geoms), geoms.length))
    }
    case 'hasz':
    case 'isempty':
    case 'issimple':
    case 'isvalid':
      return boolean(fn(A()))
    case 'area':
    case 'length':
    case 'minimumclearance':
      return floatOut(ptr => fn(A(), ptr))
    case 'normalize': {
      const geom = A()
      fn(geom)
      return { type: 'wkt', value: scope.writeWkt(geom) }
    }
    case 'difference':
    case 'intersection':
    case 'symdifference':
    case 'union':
    case 'clipbyrect':
      return wkt(fn(A(), B()))
    case 'contains':
    case 'coveredby':
    case 'covers':
    case 'crosses':
    case 'disjoint':
    case 'equals':
    case 'intersects':
    case 'overlaps':
    case 'touches':
    case 'within':
    case 'project':
      return boolean(fn(A(), B()))
    case 'distance':
    case 'frechetdistance':
    case 'hausdorffdistance':
      return floatOut(ptr => fn(A(), B(), ptr))
    case 'relate':
      return string(fn(A(), B()))
    case 'relateboundarynoderule':
      return string(fn(A(), B(), num(0, 'int', 1, 4)))
    case 'relatepattern':
      return boolean(fn(A(), B(), scope.cstr(args[0] ?? '')))
    case 'distancewithin':
    case 'equalsexact':
      return boolean(fn(A(), B(), num(0)))
    case 'setprecision':
      return wkt(fn(A(), num(0), num(1, 'int', 0, 2)))
    case 'buffer':
      return wkt(fn(A(), num(0), num(1, 'int')))
    case 'bufferwithstyle':
      return wkt(fn(A(), num(0), num(1, 'int'), num(2, 'int', 1, 3), num(3, 'int', 1, 3), num(4)))
    case 'bufferwithparams': {
      const params = geos.GEOSBufferParams_create()
      scope.defer(() => geos.GEOSBufferParams_destroy(params))
      geos.GEOSBufferParams_setQuadrantSegments(params, num(1, 'int'))
      geos.GEOSBufferParams_setEndCapStyle(params, num(2, 'int', 1, 3))
      geos.GEOSBufferParams_setJoinStyle(params, num(3, 'int', 1, 3))
      geos.GEOSBufferParams_setMitreLimit(params, num(4))
      geos.GEOSBufferParams_setSingleSided(params, num(5, 'int', 0, 1))
      return wkt(fn(A(), params, num(0)))
    }
    case 'offsetcurve':
      return wkt(fn(A(), num(0), num(1, 'int'), num(2, 'int', 1, 3), num(3)))
    case 'singlesidedbuffer':
      return wkt(fn(A(), num(0), num(1, 'int'), num(2, 'int', 1, 3), num(3), num(4, 'int', 0, 1)))
    case 'concavehull':
    case 'concavehullbylength':
      return wkt(fn(A(), num(0), num(1, 'int', 0, 1)))
    case 'concavehullofpolygons':
      return wkt(fn(A(), num(0), num(1, 'int', 0, 1), num(2, 'int', 0, 1)))
    case 'densify':
    case 'maximuminscribedcircle':
    case 'simplify':
    case 'topologypreservesimplify':
    case 'interpolate':
      return wkt(fn(A(), num(0)))
    case 'largestemptycircle':
    case 'differenceprec':
    case 'intersectionprec':
    case 'symdifferenceprec':
    case 'unionprec':
      return wkt(fn(A(), B(), num(0)))
    case 'unaryunionprec':
      return wkt(fn(A(), num(1)))
    default:
      throw new Error(`"${name}" operation not supported.`)
  }
})
