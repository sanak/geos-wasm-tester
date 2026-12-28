import { isEmpty, isWkt } from './util.js'
import { parseTestXml } from './xmltest.js'

export default function TestCasePanel (context) {
  const self = this
  const testOpSelect = document.getElementById('test-op-select')
  let testXml = null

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

  const loadTestXml = async () => {
    const optsTestXml = document.getElementById('test-xml-select').options
    const optsTestCase = document.getElementById('test-case-select').options

    optsTestCase.length = 1
    testOpSelect.hidden = true
    testXml = null

    if (optsTestXml.selectedIndex === 0) {
      return
    }
    const response = await fetch(optsTestXml[optsTestXml.selectedIndex].value)
    const xmlDocument = new DOMParser().parseFromString(await response.text(), 'text/xml')
    testXml = parseTestXml(xmlDocument)

    optsTestCase.length = testXml.cases.length + 1
    testXml.cases.forEach(({ desc }, i) => {
      optsTestCase[i + 1].text = `# ${i + 1}${desc ? ' - ' + desc : ''}`
    })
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
    context.mapIoPanel.loadInput(context.geosOp.normalizeWkt(a), 'A')
    if (!isEmpty(b)) {
      context.mapIoPanel.loadInput(context.geosOp.normalizeWkt(b), 'B')
    }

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

  const runTest = ({ name, args, swapped, expected }) => {
    const { tolerance, matcher } = testXml
    context.operationPanel.select(name, args)
    context.geosOp.compute({ expected: formatExpected(expected), tolerance, matcher, swapped })
  }

  const runSelectedTest = () => {
    const caseIdx = document.getElementById('test-case-select').selectedIndex
    runTest(testXml.cases[caseIdx - 1].tests[testOpSelect.selectedIndex])
  }

  const formatExpected = (expected) => isWkt(expected) ? context.geosOp.normalizeWkt(expected) : expected
}
