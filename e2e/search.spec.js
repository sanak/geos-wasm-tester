import { test, expect } from './fixtures.js'

test.beforeEach(({ app, page }) => {
  app.search = page.getByRole('searchbox', { name: 'Search operations' })
  app.operations = page.locator('#operation-select')
  app.method = page.locator('#method-span')
})

test('narrows the list and keeps the operation until another one is chosen', async ({ app }) => {
  await app.search.fill('hull convex')
  await expect(app.operations.locator('option')).toHaveText(['convexHull'])
  await expect(app.operations.locator('optgroup')).toHaveAttribute('label', 'Construction')
  await expect(app.method).toHaveText('GEOSEnvelope')

  await app.operations.selectOption({ label: 'convexHull' })
  await expect(app.method).toHaveText('GEOSConvexHull')
  await expect(app.search).toHaveValue('hull convex')

  await app.search.fill('')
  await expect(app.operations.locator('option')).toHaveCount(136)
  await expect(app.operations).toHaveValue('GEOSConvexHull')
  // Scrolled to the operation. Options have no box to measure in WebKit.
  await expect.poll(() => app.operations.evaluate(select => select.scrollTop)).toBeGreaterThan(0)
})

test('chooses the first match with Enter, or the one with exactly this name', async ({ app }) => {
  await app.search.fill('voronoi')
  await app.search.press('Enter')
  await expect(app.method).toHaveText('GEOSVoronoiDiagram')

  await app.search.fill('union')
  await app.search.press('Enter')
  await expect(app.method).toHaveText('GEOSUnion')
})

test('says when nothing matches', async ({ app }) => {
  await app.search.fill('nope')
  await expect(app.operations.locator('option')).toHaveText(['No matches'])
  await app.search.press('Enter')
  await expect(app.method).toHaveText('GEOSEnvelope')
})

test('clears the search when a test case needs an operation that is not in the list', async ({ app }) => {
  await app.search.fill('buffer')
  await app.loadTestXml('TestCentroid.xml')
  await app.selectTestCase(3)
  await expect(app.search).toHaveValue('')
  await expect(app.operations).toHaveValue('GEOSGetCentroid')
  await expect(app.result).toHaveValue('POINT (15 15)')
})
