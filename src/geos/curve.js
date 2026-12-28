export const DEFAULT_STEP_DEGREES = 4

export const hasCurves = (wkt) => /CIRCULARSTRING|COMPOUNDCURVE|CURVEPOLYGON|MULTICURVE|MULTISURFACE/i.test(wkt)

/** Replaces arcs with line segments. GEOS crashes when called without parameters. */
export const linearize = ({ geos, scope }, geom, maxStepDegrees = DEFAULT_STEP_DEGREES) => {
  const params = geos.GEOSCurveToLineParams_create()
  scope.defer(() => geos.GEOSCurveToLineParams_destroy(params))
  geos.GEOSCurveToLineParams_setMaxStepDegrees(params, maxStepDegrees)
  return scope.own(geos.GEOSCurveToLine(geom, params))
}
