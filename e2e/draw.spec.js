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
  // Drawn from corner to corner with two clicks, following the pointer in between
  await app.clickMap(0, 0)
  await app.clickMap(60, 60)
  await expect(app.inputA).toHaveValue(/^POLYGON\(\(/)
})

// A finger is never still, and sends no moves between two taps
for (const move of [0, 4, 8]) {
  test(`draws a regular polygon with two taps that move by ${move} px`, async ({ app }) => {
    await app.selectTool('drawregular')
    expect(await app.isBlueAt(-60, -60)).toBe(false)
    await app.touchMap(-60, -60, move)
    await expect.poll(() => app.isBlueAt(-60, -60)).toBe(true)
    await expect(app.inputA).toHaveValue('')
    await app.touchMap(60, 60, move)
    await expect(app.inputA).toHaveValue(/^POLYGON\(\(/)
  })
}

test('moves the map while drawing a regular polygon by touch', async ({ app }) => {
  await app.selectTool('drawregular')
  // Moving the map does not set the first point
  await app.touchMap(-60, -60, 40)
  await app.touchMap(60, 60)
  await expect(app.inputA).toHaveValue('')
  // Nor does it finish the polygon or lose its first point
  await app.touchMap(0, 60, 40)
  await expect(app.inputA).toHaveValue('')
  await app.touchMap(-60, -60)
  await expect(app.inputA).toHaveValue(/^POLYGON\(\(/)
})

test('does not zoom the map when a regular polygon is drawn with two quick taps', async ({ app }) => {
  await app.selectTool('drawregular')
  // Otherwise the first tap makes a double click with the click on the tool
  await app.page.waitForTimeout(300)
  await app.touchMap(-60, -60)
  await app.touchMap(60, 60)
  await expect(app.inputA).toHaveValue(/^POLYGON/)
  // Longer than the animation of a zoom
  await app.page.waitForTimeout(500)
  expect(await app.isBlueAt(-50, -50)).toBe(true)
  expect(await app.isBlueAt(-80, -80)).toBe(false)
})

test('changes the number of sides by one with a tap', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true })
  const page = await context.newPage()
  await page.goto('./')
  await page.locator('.ol-drawregular > button').tap()
  const sides = page.locator('.ol-drawregular .ol-text-button > div > div')
  await sides.locator('div').last().tap()
  await expect(sides).toHaveText('5 pts')
  await sides.locator('div').first().tap()
  await expect(sides).toHaveText('4 pts')
  await context.close()
})

test('selects and deletes a geometry', async ({ app }) => {
  await drawSquare(app)
  await expect(app.inputA).toHaveValue(/^POLYGON/)

  await app.selectTool('selection')
  await app.clickMap(0, 0)
  await app.selectTool('delete')
  await expect(app.inputA).toHaveValue('')
})
