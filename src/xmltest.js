const QUADRANT_SEGMENTS = '8'

const gridSizeFromScale = (scale) => String(1 / Number(scale))

const overlayNG = (args, precision) => {
  if (args[0]) return [gridSizeFromScale(args[0])]
  return [precision.type === 'FIXED' ? gridSizeFromScale(precision.scale) : '0']
}

// XML op name (lower case) -> operation name, and how to build its arguments
const plain = (name) => ({ name, args: args => args })
const overlay = (name) => ({ name, args: overlayNG })
const operations = {
  buffer: { name: 'buffer', args: ([width = '', segments = QUADRANT_SEGMENTS]) => [width, segments] },
  buffermitredjoin: { name: 'bufferWithParams', args: ([width]) => [width, QUADRANT_SEGMENTS, '1', '2', '10', '0'] },
  buffersinglesided: {
    name: 'singleSidedBuffer',
    args: ([width, , side]) => [width, QUADRANT_SEGMENTS, '1', '2', side?.toLowerCase() === 'left' ? '1' : '0']
  },
  cliprect: plain('clipByRect'),
  copy: plain('clone'),
  differenceng: overlay('differencePrec'),
  differencesr: overlay('differencePrec'),
  equalsexact: { name: 'equalsExact', args: ([tolerance = '0']) => [tolerance] },
  equalstopo: plain('equals'),
  getboundary: plain('boundary'),
  getinteriorpoint: plain('pointOnSurface'),
  intersectionng: overlay('intersectionPrec'),
  intersectionsr: overlay('intersectionPrec'),
  iswithindistance: plain('distanceWithin'),
  minclearance: plain('minimumClearance'),
  minclearanceline: plain('minimumClearanceLine'),
  reduceprecision: plain('setPrecision'),
  relate: plain('relatePattern'),
  relatebnr: plain('relateBoundaryNodeRule'),
  relatestring: plain('relate'),
  simplifydp: plain('simplify'),
  simplifytp: plain('topologyPreserveSimplify'),
  symdifferenceng: overlay('symDifferencePrec'),
  symdifferencesr: overlay('symDifferencePrec'),
  unionng: overlay('unionPrec'),
  unionsr: overlay('unionPrec'),
  unaryunionng: overlay('unaryUnionPrec'),
  unaryunionsr: overlay('unaryUnionPrec')
}
for (const name of [
  'area', 'areaTest', 'buildArea', 'contains', 'convexHull', 'coveredBy', 'covers', 'crosses', 'densify', 'difference',
  'disjoint', 'distance', 'getCentroid', 'intersection', 'intersects', 'isSimple', 'isValid', 'length', 'lineMerge',
  'makeValid', 'overlaps', 'overlayAreaTest', 'polygonize', 'symDifference', 'touches', 'union', 'unaryUnion', 'unionArea',
  'unionLength', 'within'
]) {
  operations[name.toLowerCase()] = plain(name)
}

// Operations that tests with PreparedGeometryOperation run on a prepared geometry
const preparedNames = { contains: 'preparedContains', covers: 'preparedCovers', intersects: 'preparedIntersects' }

// With a single geometry, a union is a unary union
const unaryNames = { union: 'unaryUnion', unionPrec: 'unaryUnionPrec' }

// GEOS compares the results of these in their own way
const matchers = {
  areatest: 'MaxValueMatcher',
  union: 'UnionResultMatcher',
  unionarea: 'RelativeResultMatcher',
  unionlength: 'RelativeResultMatcher',
  unionng: 'UnionResultMatcher'
}

const childText = (node, tagName) => node.getElementsByTagName(tagName)[0]?.textContent.trim()

const lastSegment = (className) => className?.split('.').pop() ?? null

const parsePrecision = (node) => {
  const scale = parseFloat(node?.getAttribute('scale'))
  const type = node?.getAttribute('type')
  if (!type?.startsWith('FLOATING') && !isNaN(scale)) return { type: 'FIXED', scale }
  return { type: type || 'FLOATING' }
}

const resolveName = (operation, isUnary, isPrepared) => {
  if (!operation) return null
  return (isUnary && unaryNames[operation.name]) || (isPrepared && preparedNames[operation.name]) || operation.name
}

const parseOp = (op, geoms, { precision, prepared, matcher }) => {
  const xmlName = op.getAttribute('name')
  const geomArgs = []
  const args = []
  for (let i = 1; op.getAttribute(`arg${i}`); i++) {
    const value = op.getAttribute(`arg${i}`).trim()
    if (/^[ab]$/i.test(value)) geomArgs.push(value.toUpperCase())
    else args.push(value)
  }

  const operation = operations[xmlName.toLowerCase()]
  const [first = 'A', second = first === 'A' ? 'B' : 'A'] = geomArgs
  return {
    xmlName,
    name: resolveName(operation, geomArgs.length < 2, prepared),
    a: geoms[first],
    b: geoms[second],
    swapped: first === 'B',
    args: operation ? operation.args(args, precision) : args,
    matcher: matcher ?? matchers[xmlName.toLowerCase()] ?? null,
    expected: op.textContent.trim()
  }
}

/**
 * Reads a GEOS/JTS test XML file.
 * @param {Document} document
 */
export const parseTestXml = (document) => {
  const precision = parsePrecision(document.getElementsByTagName('precisionModel')[0])
  const prepared = lastSegment(childText(document, 'geometryOperation')) === 'PreparedGeometryOperation'
  const matcher = lastSegment(childText(document, 'resultMatcher'))
  return {
    precision,
    tolerance: parseFloat(childText(document, 'tolerance')) || 0,
    prepared,
    cases: Array.from(document.getElementsByTagName('case'), (node) => {
      const geoms = { A: childText(node, 'a'), B: childText(node, 'b') }
      return {
        desc: childText(node, 'desc') ?? '',
        a: geoms.A,
        b: geoms.B,
        tests: Array.from(node.getElementsByTagName('op'), op => parseOp(op, geoms, { precision, prepared, matcher }))
      }
    })
  }
}
