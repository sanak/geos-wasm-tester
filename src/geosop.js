import initGeosJs from 'geos-wasm'
import { compareResult } from './geos/compare.js'
import { compute } from './geos/compute.js'
import { withScope } from './geos/memory.js'
import { isEmpty } from './util.js'

const MAX_ARGS = 7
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

  this.normalizeWkt = (wkt) => withScope(geos, scope => scope.writeWkt(scope.readWkt(wkt)))

  const readRequest = (swapped) => {
    const wktA = document.getElementById('input-a-text').value
    const wktB = document.getElementById('input-b-text').value
    const args = []
    for (let i = 2; i <= MAX_ARGS; i++) {
      const argText = document.getElementById(`arg${i}-text`)
      const isVisible = document.getElementById(`arg${i}-div`).style.display !== 'none'
      // Disabled fields stand for the geometries
      if (isVisible && !argText.disabled) args.push(argText.value)
    }
    return {
      name: document.getElementById('operation-select').selectedOptions[0].text,
      a: swapped ? wktB : wktA,
      b: swapped ? wktA : wktB,
      args,
      precision: {
        type: document.getElementById('precision-model-select').value,
        scale: parseFloat(document.getElementById('fixed-scale-text').value)
      }
    }
  }

  const showResult = (result, expected, options) => {
    const resultText = document.getElementById('result-text')
    const expectedText = document.getElementById('expected-text')
    resultText.value = result.value
    expectedText.value = expected ?? ''

    let color = COLORS.none
    if (!isEmpty(expected)) {
      color = compareResult(geos, result, expected, options) ? COLORS.match : COLORS.mismatch
    }
    resultText.style.backgroundColor = color
    expectedText.style.backgroundColor = color

    if (result.type === 'wkt') {
      context.mapIoPanel.loadOutput(result.value, expected)
    }
  }

  /**
   * Runs the selected operation on the current input.
   * @param {{ expected?: string, swapped?: boolean, tolerance?: number, matcher?: string }} test
   */
  this.compute = ({ expected, swapped = false, tolerance, matcher } = {}) => {
    context.mapIoPanel.clearOutput()

    const hasExpected = !isEmpty(expected)
    document.getElementById('expected-radio').disabled = !hasExpected
    context.mapIoPanel.setOutputType(hasExpected ? 'Expected' : 'Result')

    try {
      const request = readRequest(swapped)
      const result = compute(geos, request)
      showResult(result, expected, { tolerance, matcher, distance: Number(request.args[0]) })
    } catch (e) {
      console.error(e)
      alert(e.message)
    }
  }
}
