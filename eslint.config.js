import neostandard from 'neostandard'

export default neostandard({
  env: ['browser', 'node'],
  ignores: ['dist', 'playwright-report', 'test-results'],
  noJsx: true
})
