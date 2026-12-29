import initGeosJs from 'geos-wasm'
import { compareResult } from './geos/compare.js'
import { compute } from './geos/compute.js'
import { displayParts } from './geos/display.js'
import { withScope } from './geos/memory.js'
import { isEmpty } from './util.js'

const COLORS = { none: '#ffffff', match: '#ccffcc', mismatch: '#ffcccc' }

export default function GeosOp (context) {
  const self = this
  let geos

  this.init = async () => {
    try {
      geos = await initGeosJs()
      return self
    } catch (ex) {
      console.error(`init: ${ex}`)
      geos = null
    }
  }

  this.normalizeWkt = (text) => withScope(geos, scope => scope.writeWkt(scope.readGeom(text)))

  this.displayParts = (text) => displayParts(geos, text)

  const readRequest = () => {
    const { name, args, swapped } = context.operationPanel.current()
    const wktA = document.getElementById('input-a-text').value
    const wktB = document.getElementById('input-b-text').value
    return {
      name,
      args,
      a: swapped ? wktB : wktA,
      b: swapped ? wktA : wktB,
      precision: {
        type: document.getElementById('precision-model-select').value,
        scale: parseFloat(document.getElementById('fixed-scale-text').value)
      }
    }
  }

  const showResult = (result, expected, options) => {
    const resultText = document.getElementById('result-text')
    const expectedText = document.getElementById('expected-text')
    resultText.value = result.note ? `${result.value}\n${result.note}` : result.value
    expectedText.value = expected ?? ''

    let color = COLORS.none
    if (!isEmpty(expected)) {
      color = compareResult(geos, result, expected, options) ? COLORS.match : COLORS.mismatch
    }
    resultText.style.backgroundColor = color
    expectedText.style.backgroundColor = color

    if (result.clusters) {
      context.mapIoPanel.loadClusters(result.clusters)
      return
    }
    context.mapIoPanel.loadOutput({
      result: result.parts,
      expected: result.type === 'wkt' && !isEmpty(expected) ? self.displayParts(expected) : []
    })
  }

  /**
   * Runs the selected operation on the current input.
   * @param {{ expected?: string, tolerance?: number, matcher?: string }} test
   */
  this.compute = ({ expected, tolerance, matcher } = {}) => {
    context.mapIoPanel.clearOutput()

    const hasExpected = !isEmpty(expected)
    document.getElementById('expected-radio').disabled = !hasExpected
    context.mapIoPanel.setOutputType(hasExpected ? 'Expected' : 'Result')

    try {
      const request = readRequest()
      const result = compute(geos, request)
      showResult(result, expected, { tolerance, matcher, distance: Number(request.args[0]) })
    } catch (e) {
      console.error(e)
      alert(e.message)
    }
  }
}
