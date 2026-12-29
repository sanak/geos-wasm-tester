import { test, expect } from './fixtures.js'

const drawSquare = async (app) => {
  await app.selectTool('drawpolygon')
  await app.clickMap(-80, -80)
  await app.clickMap(80, -80)
  await app.clickMap(80, 80)
  await app.clickMap(-80, 80)
  await app.page.locator('.ol-drawpolygon').getByText('finish').click()
}

test('draws a point and computes with it', async ({ app }) => {
  await app.selectTool('drawpoint')
  await app.clickMap(0, 0)
  await expect(app.inputA).toHaveValue(/^POINT\(/)
  await app.compute('isEmpty')
  await expect(app.result).toHaveValue('false')
})

test('draws into B when B is selected', async ({ app, page }) => {
  await page.locator('#b-radio').check()
  await app.selectTool('drawpoint')
  await app.clickMap(0, 0)
  await expect(app.inputB).toHaveValue(/^POINT\(/)
  await expect(app.inputA).toHaveValue('')
})

test('draws a line', async ({ app, page }) => {
  await app.selectTool('drawline')
  await app.clickMap(-80, 0)
  await app.clickMap(0, 80)
  await app.clickMap(80, 0)
  await page.locator('.ol-drawline').getByText('finish').click()
  await expect(app.inputA).toHaveValue(/^LINESTRING\(/)
})

test('draws a polygon with a hole', async ({ app, page }) => {
  await drawSquare(app)
  await expect(app.inputA).toHaveValue(/^POLYGON\(\([^()]+\)\)$/)

  await app.selectTool('drawhole')
  await app.clickMap(-30, -30)
  await app.clickMap(30, -30)
  await app.clickMap(30, 30)
  await page.locator('.ol-drawhole').getByText('finish').click()
  await expect(app.inputA).toHaveValue(/^POLYGON\(\([^()]+\), ?\([^()]+\)\)$/)
})

test('draws a regular polygon', async ({ app }) => {
  await app.selectTool('drawregular')
  // Drawn from the center with two clicks, following the pointer in between
  await app.clickMap(0, 0)
  await app.clickMap(60, 60)
  await expect(app.inputA).toHaveValue(/^POLYGON\(\(/)
})

test('selects and deletes a geometry', async ({ app }) => {
  await drawSquare(app)
  await expect(app.inputA).toHaveValue(/^POLYGON/)

  await app.selectTool('selection')
  await app.clickMap(0, 0)
  await app.selectTool('delete')
  await expect(app.inputA).toHaveValue('')
})
