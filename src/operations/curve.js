import { linearize } from '../geos/curve.js'
import { float } from './args.js'

const curveToLine = ({ geos, scope, geoms: [geom], args: [maxStepDegrees] }) =>
  linearize({ geos, scope }, geom, maxStepDegrees)

const lineToCurve = ({ geos, scope, fn, geoms }) => {
  const params = geos.GEOSLineToCurveParams_create()
  scope.defer(() => geos.GEOSLineToCurveParams_destroy(params))
  return fn(...geoms, params)
}

export const curve = [
  {
    name: 'curveToLine',
    fn: 'GEOSCurveToLine',
    inputs: ['A'],
    args: [float('Max Step Degrees', 4)],
    result: 'geometry',
    run: curveToLine
  },
  { name: 'lineToCurve', fn: 'GEOSLineToCurve', inputs: ['A'], args: [], result: 'geometry', run: lineToCurve }
]
