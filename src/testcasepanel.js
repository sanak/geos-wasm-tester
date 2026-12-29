import { isEmpty, isHexWkb, isWkt } from './util.js'
import { parseTestXml } from './xmltest.js'

export default function TestCasePanel (context) {
  const self = this
  const testOpSelect = document.getElementById('test-op-select')
  let testXml = null
  let lastRequest = 0

  this.init = () => {
    const path = location.href.replace('index.html', '')
    addTestXmls(`${path}/tests/testxml.json`)

    const loadTestXmlButton = document.getElementById('load-test-xml-button')
    const testCaseSelect = document.getElementById('test-case-select')
    loadTestXmlButton.addEventListener('click', loadTestXml)
    testCaseSelect.addEventListener('change', loadTestCase)
    testOpSelect.addEventListener('change', runSelectedTest)
    return self
  }

  const addTestXmls = async (testXmlJsonPath) => {
    const res = await fetch(testXmlJsonPath)
    const testXmlJson = await res.json()
    const testXmlSelect = document.getElementById('test-xml-select')
    const optDefault = document.createElement('option')
    optDefault.selected = true
    optDefault.text = ' --- Select Below ---'
    testXmlSelect.appendChild(optDefault)
    for (const key of Object.keys(testXmlJson)) {
      if (key.startsWith('//')) {
        continue
      }
      const optGroup = document.createElement('optgroup')
      optGroup.label = key
      testXmlSelect.appendChild(optGroup)
      const items = testXmlJson[key]
      for (let i = 0; i < items.length; i++) {
        if (items[i].startsWith('//')) {
          continue
        }
        const opt = document.createElement('option')
        opt.text = items[i]
        opt.value = `./tests/${key}/${items[i]}`
        optGroup.appendChild(opt)
      }
    }
  }

  const fetchTestXml = async (url) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Could not load ${url} (${response.status}).`)
    return parseTestXml(new DOMParser().parseFromString(await response.text(), 'text/xml'))
  }

  const loadTestXml = async () => {
    const testXmlSelect = document.getElementById('test-xml-select')
    const optsTestCase = document.getElementById('test-case-select').options

    const request = ++lastRequest
    optsTestCase.length = 1
    testOpSelect.hidden = true
    testXml = null

    if (testXmlSelect.selectedIndex === 0) {
      return
    }
    try {
      const loaded = await fetchTestXml(testXmlSelect.value)
      // Another file was requested in the meantime
      if (request !== lastRequest) return
      testXml = loaded
    } catch (e) {
      console.error(e)
      if (request === lastRequest) alert(e.message)
      return
    }

    optsTestCase.length = testXml.cases.length + 1
    testXml.cases.forEach(({ desc }, i) => {
      optsTestCase[i + 1].text = `# ${i + 1}${desc ? ' - ' + desc : ''}`
    })
  }

  /** Some tests have invalid input: show it as it is, computing then reports the error. */
  const formatWkt = (wkt) => {
    try {
      return context.geosOp.normalizeWkt(wkt)
    } catch (e) {
      console.error(e)
      return wkt
    }
  }

  const loadGeometry = (wkt, type) => {
    if (isEmpty(wkt)) return
    try {
      context.mapIoPanel.loadInput(formatWkt(wkt), type)
    } catch (e) {
      console.error(e)
    }
  }

  const loadTestCase = () => {
    context.mapIoPanel.clearInput(true)
    context.mapIoPanel.clearOutput()
    testOpSelect.hidden = true

    const caseIdx = document.getElementById('test-case-select').selectedIndex
    if (!testXml || caseIdx === 0) {
      return
    }

    const { precision, cases } = testXml
    context.mapIoPanel.updatePrecisionModel(precision.type, precision.scale)

    const { a, b, tests } = cases[caseIdx - 1]
    loadGeometry(a, 'A')
    loadGeometry(b, 'B')

    testOpSelect.replaceChildren(...tests.map(({ xmlName, name }, i) => {
      const option = document.createElement('option')
      option.text = `# ${i + 1} - ${xmlName}${name === null ? ' (not supported)' : ''}`
      option.disabled = name === null
      return option
    }))
    testOpSelect.hidden = tests.length < 2

    const firstSupported = tests.findIndex(({ name }) => name !== null)
    testOpSelect.selectedIndex = firstSupported
    if (firstSupported === -1) {
      if (tests.length > 0) alert(`"${tests[0].xmlName}" operation not supported.`)
      return
    }
    runTest(tests[firstSupported])
  }

  const runTest = ({ name, args, swapped, expected, matcher }) => {
    const { tolerance } = testXml
    context.operationPanel.select(name, args, swapped)
    context.geosOp.compute({ expected: formatExpected(expected), tolerance, matcher })
  }

  const runSelectedTest = () => {
    const caseIdx = document.getElementById('test-case-select').selectedIndex
    runTest(testXml.cases[caseIdx - 1].tests[testOpSelect.selectedIndex])
  }

  const formatExpected = (expected) => isWkt(expected) || isHexWkb(expected) ? formatWkt(expected) : expected
}
