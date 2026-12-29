import { isHexWkb } from '../util.js'
import { hasCurves, linearize } from './curve.js'
import { withScope } from './memory.js'

const splitGeometry = (geos, geom) => {
  if (geos.GEOSisEmpty(geom) === 1) return []
  const members = Array.from({ length: geos.GEOSGetNumGeometries(geom) }, (_, i) => geos.GEOSGetGeometryN(geom, i))
  const isCollection = geos.GEOSGeomTypeId(geom) === geos.GEOSGeomTypes.GEOS_GEOMETRYCOLLECTION
  if (isCollection || members.some(member => geos.GEOSisEmpty(member) === 1)) {
    return members.flatMap(member => splitGeometry(geos, member))
  }
  return [geom]
}

/**
 * Splits a geometry into parts that OpenLayers can parse and draw,
 * leaving out empty ones and turning curves into lines.
 * @param {object} geos
 * @param {string} text - WKT or WKB in hexadecimal digits
 * @returns {string[]} WKT of each part
 */
export const displayParts = (geos, text) => withScope(geos, (scope) => {
  const geom = scope.readGeom(text)
  const wkt = isHexWkb(text) ? scope.writeWkt(geom) : text
  const drawable = hasCurves(wkt) ? linearize({ geos, scope }, geom) : geom
  return splitGeometry(geos, drawable).map(scope.writeWkt)
})
