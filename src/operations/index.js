import * as basic from './basic.js'
import { cluster } from './cluster.js'
import { coverage } from './coverage.js'
import { curve } from './curve.js'
import { prepared } from './prepared.js'
import { xmlTester } from './xmltester.js'

/**
 * @typedef {object} Operation
 * @property {string} name - shown in the UI and used to look the operation up
 * @property {string} fn - name of the GEOS function
 * @property {['A']|['A','B']} inputs
 * @property {import('./args.js').Arg[]} args - arguments besides the geometries
 * @property {string} result - how to read the return value, see `readers` in geos/compute.js
 * @property {(ctx: object) => any} [run] - calls `fn` when it takes more than geometries and `args`
 */

const groups = [
  { label: 'Geometry', operations: basic.geometry },
  { label: 'Metric', operations: basic.metric },
  { label: 'Validity', operations: basic.validity },
  { label: 'Construction', operations: basic.construction },
  { label: 'Distance', operations: basic.distance },
  { label: 'Spatial Relationship', operations: basic.relationship },
  { label: 'Overlay', operations: basic.overlay },
  { label: 'Linear Referencing', operations: basic.linearReferencing },
  { label: 'Coverage', operations: coverage },
  { label: 'Prepared (A is prepared)', operations: prepared },
  { label: 'Clustering', operations: cluster },
  { label: 'Curve', operations: curve },
  { label: 'Test (XMLTester)', operations: xmlTester }
]

const byName = new Map(
  groups.flatMap(({ operations }) => operations).map(operation => [operation.name.toLowerCase(), operation]))

/** @returns {{ label: string, operations: Operation[] }[]} groups in display order */
export const operationGroups = () => groups

/**
 * Finds operations by words that all occur in the name, the GEOS function or the group label.
 * @param {string} query - an empty query finds all operations
 * @returns {{ label: string, operations: Operation[] }[]} groups that have a match
 */
export const searchOperations = (query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return groups
    .map(({ label, operations }) => ({
      label,
      operations: operations.filter(({ name, fn }) => {
        const text = `${name} ${fn} ${label}`.toLowerCase()
        return words.every(word => text.includes(word))
      })
    }))
    .filter(({ operations }) => operations.length > 0)
}

/** @returns {Operation|undefined} */
export const findOperation = (name) => byName.get(name.toLowerCase())
