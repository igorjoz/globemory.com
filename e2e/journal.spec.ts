import { test, expect, type Page } from '@playwright/test'
import { themes } from '../src/domain/model'
import { directions } from '../src/lab/directions'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const issues: string[] = []
test.beforeEach(async ({ page }) => {
  issues.length = 0
  page.on('pageerror', (err) => issues.push(err.stack ?? err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
test.afterEach(() => expect(issues).toEqual([]))
async function load(page: Page, slug: string) {
  await page.goto('/' + slug)
  await expect(page.locator('.world canvas')).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
}
test('lab preference, comparison and routes', async ({ page }) => {
  await page.goto('/design-lab')
  const favorite = button(page, 'Favorite Modern Atlas')
  await favorite.click()
  await page.reload()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Compare designs').click()
  await expect(page.locator('dialog a')).toHaveCount(themes.length)
  await page.keyboard.press('Escape')
  for (const slug of themes)
    await expect(page.getByLabel('Open ' + directions[slug].name)).toHaveAttribute(
      'href',
      '/' + slug,
    )
})
test('year, country, map colors and design context', async ({ page }) => {
  await load(page, 'modern-atlas')
  await button(page, '2024').click()
  await page.getByLabel('Timeline mode').selectOption('single')
  await expect(page.locator('.summary')).toContainText('2 journeys')
  await button(page, 'Filters').click()
  await page.getByRole('combobox', { name: 'country' }).selectOption('ITA')
  await button(page, 'Show 1 journey').click()
  await expect(page.locator('h1')).toHaveText('The Amalfi coast')
  await button(page, 'Map colors').click()
  await button(page, 'Warm to Cold').click()
  await button(page, 'Year Colors').click()
  await expect(page.locator('.legend')).toHaveText('2024')
  await page.keyboard.press('Escape')
  for (const slug of themes.slice(1)) {
    await page.locator('.trail button').click()
    await page.locator('dialog a[href="/' + slug + '"]').click()
    await expect(page.locator('.summary')).toContainText('1 journey')
    await expect(page.locator('h1')).toHaveText('The Amalfi coast')
    await expect(page.locator('.world canvas')).toHaveCount(1)
  }
  await button(page, 'Dark mode').click()
  await expect(page.locator('.explorer')).toHaveClass(/night/)
  await button(page, '2020').click()
  await button(page, 'Reset filters and year').click()
  await expect(page.locator('.summary')).toContainText('18 journeys')
  await page.getByLabel('Back to Design Lab').click()
  await expect(page.locator('canvas')).toHaveCount(0)
})
test('album, keyboard, place, chapter, projection, zoom and drag', async ({ page }) => {
  await load(page, 'expedition-journal')
  // GeoJSON requests originate in a MapLibre worker.
  const detail = page.waitForResponse('**/geo/detail.json')
  await button(page, 'Read chapter').click()
  expect((await detail).ok()).toBe(true)
  await page.waitForTimeout(1000)
  await page.screenshot({ path: 'docs/screenshots/expedition-journal/chapter.jpg', quality: 90 })
  await expect(page.locator('.reader section:not(.profile)')).toHaveCount(3)
  await page.locator('.reader section:not(.profile) button').first().click()
  await expect(page.locator('.viewer footer')).toContainText('1 / 3')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.viewer footer')).toContainText('2 / 3')
  await page.keyboard.press('Escape')
  await button(page, 'Back to world').click()
  await button(page, 'Album').click()
  await expect(page.locator('.photo-grid button')).toHaveCount(54)
  await page.screenshot({ path: 'docs/screenshots/expedition-journal/album.jpg', quality: 90 })
  await page.locator('.photo-grid button').first().click()
  await expect(page.locator('.viewer footer')).toContainText('1 / 54')
  await page.keyboard.press('ArrowLeft')
  await button(page, 'Show Hamnøy on map').click()
  await expect(page.locator('h1')).toContainText('Arctic Circle')
  await button(page, '2D map').click()
  await button(page, 'Zoom in').click()
  await button(page, 'Zoom out').click()
  await button(page, '3D globe').click()
  await button(page, 'World view').click()
  const canvas = page.locator('.world canvas')
  const box = (await canvas.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height * 0.65
  await page.mouse.move(x, y)
  await expect(page.locator('.hint')).toBeVisible()
  const before = await canvas.screenshot()
  await page.mouse.down()
  await page.mouse.move(x - 120, y, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  expect((await canvas.screenshot()).equals(before)).toBeFalsy()
})
test('chronological replay, pause, skip, speed, seek and restart', async ({ page }) => {
  await load(page, 'cinematic-earth')
  await button(page, 'Replay journeys').click()
  await expect(page.locator('h1')).toHaveText('Bohemian light')
  await button(page, 'Pause').click()
  await button(page, 'Playback speed').click()
  await button(page, 'Skip trip').click()
  await expect(page.locator('h1')).toHaveText('From river to sea')
  await button(page, '2022').click()
  await expect(page.locator('h1')).toHaveText('Nights in Japan')
  await page.screenshot({ path: 'docs/screenshots/cinematic-earth/replay.jpg', quality: 90 })
  await button(page, 'Explore memory').click()
  await button(page, 'Back to world').click()
  await button(page, 'Restart').click()
  await button(page, 'Exit replay').click()
  await expect(page.locator('.summary')).toContainText('18 journeys')
})
test('touch viewport and WebGL fallback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, ctx, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, ctx, args)
      },
    })
  })
  await page.goto('/living-atlas')
  await expect(page.locator('.map-status')).toContainText('Map unavailable')
  await button(page, '2018').click()
  await button(page, 'Journeys').click()
  await expect(page.locator('.trip-row')).toHaveCount(4)
  await page.keyboard.press('Escape')
  await button(page, 'Album').click()
  await expect(page.locator('.photo-grid button')).toHaveCount(12)
})

test.describe('phone gestures', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true })
  test('swipe photo and escape back to the album', async ({ page }) => {
    await load(page, 'living-atlas')
    await button(page, 'Album').tap()
    await page.locator('.photo-grid button').first().tap()
    await expect(page.locator('.viewer footer')).toContainText('1 / 54')
    const session = await page.context().newCDPSession(page)
    for (const x of [300, 250, 190, 130, 50]) {
      await session.send('Input.dispatchTouchEvent', {
        type: x === 300 ? 'touchStart' : 'touchMove',
        touchPoints: [{ x, y: 280 }],
      })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.locator('.viewer footer')).toContainText('2 / 54')
    await page.keyboard.press('Escape')
    await expect(page.locator('.photo-grid')).toBeVisible()
    await button(page, 'Close').tap()
    await button(page, '2020').tap()
    await expect(page.locator('h1')).toHaveText('Over the Atlas')
  })
})
