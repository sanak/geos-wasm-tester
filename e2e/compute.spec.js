import { test, expect } from './fixtures.js'

const SQUARE = 'POLYGON((0 0, 100 0, 100 100, 0 100, 0 0))'
const SHIFTED_SQUARE = 'POLYGON((50 50, 150 50, 150 150, 50 150, 50 50))'

const CLUSTER_1 = [230, 159, 0]
const CLUSTER_2 = [0, 158, 115]

test('starts with the default operation selected', async ({ app, page }) => {
  await expect(page.locator('#method-span')).toHaveText('GEOSEnvelope')
  await expect(page.locator('#map canvas').first()).toBeVisible()
})

test('computes an operation on one geometry', async ({ app }) => {
  await app.load('A', 'LINESTRING(0 0, 10 20)')
  await app.compute('envelope')
  await expect(app.result).toHaveValue('POLYGON ((0 0, 10 0, 10 20, 0 20, 0 0))')
})

test('computes an operation on two geometries', async ({ app }) => {
  await app.load('A', SQUARE)
  await app.load('B', SHIFTED_SQUARE)
  await app.compute('intersects')
  await expect(app.result).toHaveValue('true')
  await app.compute('distance')
  await expect(app.result).toHaveValue('0')
})

test('passes the arguments to the operation', async ({ app, page }) => {
  await app.load('A', 'POINT(0 0)')
  await app.load('B', 'POINT(0 5)')
  await page.locator('#operation-select').selectOption({ label: 'distanceWithin' })
  const distance = page.locator('#args').getByLabel('Distance')

  await distance.fill('4')
  await page.locator('#compute-button').click()
  await expect(app.result).toHaveValue('false')

  await distance.fill('6')
  await page.locator('#compute-button').click()
  await expect(app.result).toHaveValue('true')
})

test('reports invalid WKT and keeps working', async ({ app }) => {
  await app.load('A', 'POINT(1')
  expect(await app.takeAlert()).toContain('ParseException')
  await expect(app.inputA).toHaveValue('POINT(1')

  await app.load('A', 'POINT(1 2)')
  await app.compute('envelope')
  await expect(app.result).toHaveValue('POINT (1 2)')
})

test('clears input and output', async ({ app, page }) => {
  await app.load('A', SQUARE)
  await app.compute('envelope')
  await page.locator('#clear-output-button').click()
  await expect(app.result).toHaveValue('')
  await page.locator('#clear-input-button').click()
  await expect(app.inputA).toHaveValue('')
})

test('draws each cluster in its own color', async ({ app }) => {
  await app.load('A', 'MULTIPOINT((0 0), (1 0), (100 100), (101 100))')
  await app.compute('clusterGeometryDistance')
  await expect.poll(() => app.countPixels(CLUSTER_1)).toBeGreaterThan(20)
  await expect.poll(() => app.countPixels(CLUSTER_2)).toBeGreaterThan(20)
})

test('passes drop-down lists and checkboxes to the operation', async ({ app, page }) => {
  await app.load('A', 'LINESTRING(0 0, 10 0)')
  await app.compute('bufferWithParams')
  const args = page.locator('#args')
  await args.getByLabel('Width').fill('1')
  await args.getByLabel('End Cap Style').selectOption({ label: '2: Flat' })
  await page.locator('#compute-button').click()
  await expect(app.result).toHaveValue('POLYGON ((10 1, 10 -1, 0 -1, 0 1, 10 1))')

  await args.getByLabel('Single Sided').check()
  await page.locator('#compute-button').click()
  await expect(app.result).toHaveValue('POLYGON ((10 0, 0 0, 0 1, 10 1, 10 0))')
})

test('takes WKB in hexadecimal digits as input', async ({ app }) => {
  const point = '0101000000000000000000F03F0000000000000040'
  await app.load('A', point)
  // Drawn, but the text stays as it was entered
  await expect.poll(() => app.isBlueAt(0, 0)).toBe(true)
  await expect(app.inputA).toHaveValue(point)
  await app.compute('envelope')
  await expect(app.result).toHaveValue('POINT (1 2)')
})
