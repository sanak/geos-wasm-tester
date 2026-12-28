import { readFileSync } from 'node:fs'
import { parentPort } from 'node:worker_threads'
import { DOMParser } from '@xmldom/xmldom'
import initGeosJs from 'geos-wasm'
import { compareResult } from '../../src/geos/compare.js'
import { compute } from '../../src/geos/compute.js'
import { parseTestXml } from '../../src/xmltest.js'

const geos = await initGeosJs({ noticeHandler: () => {} })

const isHexWkb = (geom) => /^[0-9A-Fa-f\s]+$/.test(geom ?? '')

const runTest = ({ name, a, b, args, expected }, { precision, tolerance, matcher }) => {
  if (name === null || isHexWkb(a) || isHexWkb(b)) return { status: 'unsupported' }
  try {
    const result = compute(geos, { name, a, b, args, precision })
    const isMatch = compareResult(geos, result, expected, { tolerance, matcher, distance: Number(args[0]) })
    return { status: isMatch ? 'pass' : 'mismatch', value: result.value }
  } catch (e) {
    return { status: 'exception', value: e.message }
  }
}

parentPort.on('message', (path) => {
  // trim: some files have blank lines before the XML declaration
  const document = new DOMParser({ onError: () => {} }).parseFromString(readFileSync(path, 'utf8').trim(), 'text/xml')
  const testXml = parseTestXml(document)
  const tests = testXml.cases.flatMap((testCase, i) =>
    testCase.tests.map((test, j) => ({ key: `${i + 1}.${j + 1}`, test })))
  // Unfinished tests keep this status when the runner stops the worker
  for (const { key } of tests) parentPort.postMessage({ key, status: 'timeout' })
  for (const { key, test } of tests) {
    parentPort.postMessage({ key, xmlName: test.xmlName, ...runTest(test, testXml) })
  }
  parentPort.postMessage({ done: true })
})
