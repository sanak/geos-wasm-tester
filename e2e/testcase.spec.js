import { test, expect } from './fixtures.js'

const MATCH = 'rgb(204, 255, 204)'

test('runs a test case and shows that the result matches', async ({ app, page }) => {
  await app.loadTestXml('TestCentroid.xml')
  await app.selectTestCase(3)

  await expect(page.locator('#method-span')).toHaveText('GEOSGetCentroid')
  await expect(app.inputA).toHaveValue(/^MULTIPOINT/)
  await expect(app.expected).toBeVisible()
  await expect(app.expected).toHaveValue('POINT (15 15)')
  await expect(app.result).toHaveValue('POINT (15 15)')
  await expect(app.result).toHaveCSS('background-color', MATCH)
})

test('switches between the operations of a test case', async ({ app, page }) => {
  await app.loadTestXml('TestRelateAA.xml')
  await app.selectTestCase(1)

  const operations = page.locator('#test-op-select')
  await expect(operations).toBeVisible()
  await expect(app.inputB).toHaveValue(/^POLYGON/)
  const first = await page.locator('#method-span').textContent()

  await operations.selectOption({ index: 1 })
  await expect(page.locator('#method-span')).not.toHaveText(first)
  await expect(app.result).toHaveCSS('background-color', MATCH)
})

test('shows the WKB of a test case as WKT', async ({ app }) => {
  await app.loadTestXml('issue-geos-838.xml')
  await app.selectTestCase(1)
  await expect(app.inputA).toHaveValue(/^[A-Z]+ \(/)
  await expect(app.expected).toHaveValue(/^[A-Z]+ \(/)
  await expect(app.result).toHaveCSS('background-color', MATCH)
})

test('runs an area test and shows the largest error', async ({ app }) => {
  await app.loadTestXml('overlay/TestOverlay-geos-837.xml')
  await app.selectTestCase(1)
  await expect(app.result).toHaveCSS('background-color', MATCH)

  await app.loadTestXml('overlay/TestOverlay-stmlf.xml')
  await app.selectTestCase(1)
  await expect(app.expected).toHaveValue('true')
  await expect(app.result).toHaveValue(/^true\nlargest relative error: /)
  await expect(app.result).toHaveCSS('background-color', MATCH)
})
