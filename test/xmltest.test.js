import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DOMParser } from '@xmldom/xmldom'
import { parseTestXml } from '../src/xmltest.js'

const parse = xml => parseTestXml(new DOMParser().parseFromString(xml, 'text/xml'))
const parseOp = (op, header = '') => parse(
  `<run>${header}<case><desc>d</desc><a>POINT (0 0)</a><b>POINT (1 1)</b><test>${op}</test></case></run>`)
const first = (op, header) => parseOp(op, header).cases[0].tests[0]

test('maps names, order and arguments', () => {
  assert.deepEqual(first('<op name="differenceSR" arg1="B" arg2="A" arg3="10"> POINT (1 1) </op>'), {
    xmlName: 'differenceSR',
    name: 'differencePrec',
    a: 'POINT (1 1)',
    b: 'POINT (0 0)',
    swapped: true,
    args: ['0.1'],
    matcher: null,
    expected: 'POINT (1 1)'
  })
  assert.equal(first('<op name="union" arg1="A">x</op>').name, 'unaryUnion')
  assert.equal(first('<op name="union" arg1="A" arg2="B">x</op>').name, 'union')
  assert.equal(first('<op name="relate" arg1="A" arg2="B" arg3="T********">true</op>').name, 'relatePattern')
  assert.equal(first('<op name="equalsTopo" arg1="A" arg2="B">true</op>').name, 'equals')
  assert.equal(first('<op name="isValid" arg1="A">true</op>').name, 'isValid')
})

test('fills in defaults for buffers', () => {
  assert.deepEqual(first('<op name="buffer" arg1="a" arg2=" 7">x</op>').args, ['7', '8'])
  assert.deepEqual(first('<op name="buffer" arg1="a" arg2="7" arg3="2">x</op>').args, ['7', '2'])
  assert.deepEqual(first('<op name="bufferMitredJoin" arg1="A" arg2="-5.0">x</op>').args, ['-5.0', '8', '1', '2', '10', '0'])
  assert.deepEqual(first('<op name="buffersinglesided" arg1="a" arg2="7" arg3="3" arg4="left">x</op>').args, ['7', '8', '1', '2', '1'])
  assert.deepEqual(first('<op name="buffersinglesided" arg1="a" arg2="7" arg3="3" arg4="right">x</op>').args, ['7', '8', '1', '2', '0'])
})

test('does not invent a buffer width when the XML has none', () => {
  assert.deepEqual(first('<op name="buffer" arg1="A" arg3="60">x</op>').args, ['', '8'])
})

test('uses the precision model for NG overlays', () => {
  const op = '<op name="unionNG" arg1="A" arg2="B">x</op>'
  assert.deepEqual(first(op).args, ['0'])
  assert.deepEqual(first(op, '<precisionModel scale="10"/>').args, ['0.1'])
})

test('returns null for operations this app does not have', () => {
  assert.equal(first('<op name="intersectionSIN" arg1="A" arg2="B">x</op>').name, null)
})

test('reads the settings of the file', () => {
  const plain = parseOp('<op name="isValid" arg1="A">true</op>')
  assert.deepEqual([plain.precision, plain.tolerance, plain.prepared], [{ type: 'FLOATING' }, 0, false])
  const custom = parseOp('<op name="isValid" arg1="A">true</op>',
    '<precisionModel scale="10"/><tolerance>.01</tolerance><resultMatcher>com.x.BufferResultMatcher\n</resultMatcher>')
  assert.deepEqual([custom.precision, custom.tolerance, custom.cases[0].tests[0].matcher], [{ type: 'FIXED', scale: 10 }, 0.01, 'BufferResultMatcher'])
})

test('reads every op of every case in a real file', () => {
  const parsed = parse(readFileSync(new URL('../public/tests/general/TestPreparedPolygonPredicate.xml', import.meta.url), 'utf8'))
  assert.equal(parsed.prepared, true)
  assert.equal(parsed.cases.length, 20)
  assert.equal(parsed.cases.flatMap(c => c.tests).length, 57)
})

test('uses prepared operations when the file asks for them', () => {
  const header = '<geometryOperation>org.x.PreparedGeometryOperation</geometryOperation>'
  for (const [xmlName, name] of [['intersects', 'preparedIntersects'], ['contains', 'preparedContains'], ['covers', 'preparedCovers']]) {
    assert.equal(first(`<op name="${xmlName}" arg1="A" arg2="B">true</op>`, header).name, name)
  }
  assert.equal(first('<op name="isValid" arg1="A">true</op>', header).name, 'isValid')
})

test('compares unions as GEOS does, unless the file has its own matcher', () => {
  const op = '<op name="union" arg1="A" arg2="B">x</op>'
  assert.equal(first(op).matcher, 'UnionResultMatcher')
  assert.equal(first('<op name="intersection" arg1="A" arg2="B">x</op>').matcher, null)
  assert.equal(first(op, '<resultMatcher>com.x.BufferResultMatcher</resultMatcher>').matcher, 'BufferResultMatcher')
})

test('maps the area and length tests, with the rules of GEOS for their results', () => {
  // Many files leave out the geometries of this op
  const { name, a, b, args, matcher } = first('<op name="areatest"> 1 </op>')
  assert.deepEqual([name, a, b, args, matcher], ['areaTest', 'POINT (0 0)', 'POINT (1 1)', [], 'MaxValueMatcher'])
  const area = first('<op name="overlayareatest" arg1="A" arg2="B">true</op>')
  assert.deepEqual([area.name, area.matcher], ['overlayAreaTest', null])
  assert.equal(first('<op name="unionArea" arg1="A">1</op>').matcher, 'RelativeResultMatcher')
  assert.equal(first('<op name="unionLength" arg1="A">1</op>').name, 'unionLength')
})
