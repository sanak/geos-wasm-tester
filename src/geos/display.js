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
 * leaving out empty ones.
 * @returns {string[]} WKT of each part
 */
export const displayParts = (geos, wkt) => withScope(geos, ({ readWkt, writeWkt }) =>
  splitGeometry(geos, readWkt(wkt)).map(writeWkt))
