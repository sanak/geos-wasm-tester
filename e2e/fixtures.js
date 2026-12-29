import { test as base, expect } from '@playwright/test'

/**
 * Opens the app and waits until it is ready. Fails the test when the page
 * reports an error or opens an alert that the test did not take from `app`.
 */
export const test = base.extend({
  app: async ({ page }, use) => {
    const errors = []
    const alerts = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('dialog', async dialog => {
      alerts.push(dialog.message())
      await dialog.accept()
    })

    await page.goto('./')
    // Filled last, after GEOS and all panels are initialized
    await expect(page.locator('#test-xml-select option').first()).toBeAttached()

    await use(new App(page, alerts))

    expect(errors).toEqual([])
    expect(alerts).toEqual([])
  }
})

class App {
  constructor (page, alerts) {
    this.page = page
    this.alerts = alerts
    this.inputA = page.locator('#input-a-text')
    this.inputB = page.locator('#input-b-text')
    this.result = page.locator('#result-text')
    this.expected = page.locator('#expected-text')
  }

  /** Enters WKT and draws it on the map. */
  async load (type, wkt) {
    await this.page.locator(`#${type.toLowerCase()}-radio`).check()
    await (type === 'A' ? this.inputA : this.inputB).fill(wkt)
    await this.page.locator('#load-input-button').click()
  }

  async compute (operation) {
    await this.page.locator('#operation-select').selectOption({ label: operation })
    await this.page.locator('#compute-button').click()
  }

  async loadTestXml (label) {
    await this.page.locator('#test-xml-select').selectOption({ label })
    await this.page.locator('#load-test-xml-button').click()
    await expect(this.page.locator('#test-case-select option').nth(1)).toBeAttached()
  }

  async selectTestCase (index) {
    await this.page.locator('#test-case-select').selectOption({ index })
  }

  /** Returns the message of the next alert and marks it as expected. */
  async takeAlert () {
    await expect.poll(() => this.alerts.length).toBeGreaterThan(0)
    return this.alerts.shift()
  }

  /** Activates a tool of the edit bar, e.g. "drawpoint". */
  async selectTool (name) {
    await this.page.locator(`.ol-editbar-ext .ol-${name} > button`).click()
  }

  /** Clicks the map at an offset from its center, in pixels. */
  async clickMap (dx, dy) {
    const map = this.page.locator('#map')
    const { width, height } = await map.boundingBox()
    await map.click({ position: { x: width / 2 + dx, y: height / 2 + dy } })
  }

  /**
   * Touches the map at an offset from its center, in pixels. The finger moves
   * by `move` to the right before it is lifted, as a real one does in a tap.
   */
  async touchMap (dx, dy, move = 0) {
    await this.page.locator('#map .ol-viewport').evaluate((viewport, [dx, dy, move]) => {
      const { left, top, width, height } = viewport.getBoundingClientRect()
      const send = (type, moved) => viewport.dispatchEvent(new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 2,
        pointerType: 'touch',
        isPrimary: true,
        button: type === 'pointermove' ? -1 : 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: left + width / 2 + dx + moved,
        clientY: top + height / 2 + dy
      }))
      send('pointerdown', 0)
      if (move) {
        send('pointermove', move / 2)
        send('pointermove', move)
      }
      send('pointerup', move)
    }, [dx, dy, move])
  }

  /** Whether the map is blue, as input A, at an offset from its center, in pixels. */
  isBlueAt (dx, dy) {
    return this.page.locator('#map canvas').evaluateAll((canvases, [dx, dy]) => canvases.some(canvas => {
      if (canvas.width === 0 || canvas.height === 0) return false
      const scale = canvas.width / canvas.getBoundingClientRect().width
      const [r, , b, a] = canvas.getContext('2d')
        .getImageData(canvas.width / 2 + dx * scale, canvas.height / 2 + dy * scale, 1, 1).data
      return a > 0 && b > r
    }), [dx, dy])
  }

  /** Counts the map pixels that have exactly this opaque color. */
  countPixels (rgb) {
    return this.page.locator('#map canvas').evaluateAll((canvases, [r, g, b]) => {
      let count = 0
      for (const canvas of canvases) {
        if (canvas.width === 0 || canvas.height === 0) continue
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] === r && data[i + 1] === g && data[i + 2] === b && data[i + 3] === 255) count++
        }
      }
      return count
    }, rgb)
  }
}

export { expect }
