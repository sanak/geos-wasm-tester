import initGeosJs from 'geos-wasm'
import { compute } from '../src/geos/compute.js'

export const geos = await initGeosJs({ noticeHandler: () => {} })

export const run = (name, a, b = '', args = [], precision = { type: 'FLOATING' }) =>
  compute(geos, { name, a, b, args, precision })
