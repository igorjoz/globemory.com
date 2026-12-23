import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  const response = await page.request.post('/api/auth/sign-in/email', {
    data: { email: 'alice@example.test', password: 'screenshots-only' },
    headers: { Origin: 'http://127.0.0.1:4173' },
  })
  expect(response.status()).toBe(200)
})
async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
}

test('mobile demo leads to a clean atlas, country picker and journey editor without WebGL', async ({
  page,
}) => {
  await withoutWebGL(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('status')).toContainText('Interactive map unavailable')
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'How it works' })).toBeFocused()
  await page.getByRole('link', { name: 'Explore demo' }).click()
  await expect(page).toHaveURL(/\/demo$/)
  await expect(page.locator('.demo-label')).toHaveText('Demo')
  await expect(page.locator('.trail button')).toHaveCount(0)
  await expect(page.locator('.summary')).toContainText('18 journeys')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('searchbox').fill('nowherehere')
  await expect(page.getByRole('status')).toContainText('No matches')
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/atlas$/)
  await expect(page.getByText('Where have you been?')).toBeVisible()
  await expect(page.locator('img[src*="/photos/"],.summary,.atlas-time')).toHaveCount(0)
  const mark = page.getByRole('button', { name: 'Mark countries' })
  await mark.click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(mark).toBeFocused()
  const choice = page.getByRole('button', { name: 'Add a journey' })
  await choice.click()
  const dialog = page.getByRole('dialog', { name: 'Add a journey' })
  await expect(dialog.getByLabel('Journey name')).toBeVisible()
  await expect(dialog.getByLabel('Find a place')).toBeVisible()
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(choice).toBeFocused()
  await page.getByRole('link', { name: 'Globemory home' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('home to personal atlas and reload never request the demo album', async ({ page }) => {
  await withoutWebGL(page)
  const album: string[] = []
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/photos/')) album.push(req.url())
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(page.getByText('Where have you been?')).toBeVisible()
  await page.reload()
  await expect(page).toHaveTitle('My atlas — Globemory')
  await expect(page.getByRole('button', { name: 'Mark countries' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'World globe' })).toHaveJSProperty('complete', true)
  expect(
    await page.locator('.start-fallback img').evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0)
  expect(album).toEqual([])
})

test('browser history closes previews and compact screens keep actions visible', async ({
  page,
}) => {
  await withoutWebGL(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Create account' }).click()
  await page.getByRole('button', { name: 'Add a journey' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [600, 390],
    [680, 384],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('link', { name: 'Explore demo' })).toBeInViewport({ ratio: 1 })
    await page.getByRole('link', { name: 'Create account' }).click()
    await expect(page.getByRole('button', { name: 'Add a journey' })).toBeInViewport({ ratio: 1 })
    await page.goBack()
  }
})

for (const route of ['home', 'atlas', 'demo']) {
  test('screens and controls / ' + route, async ({ page }) => {
    const issues: string[] = []
    page.on('pageerror', (err) => issues.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') issues.push(msg.text())
    })
    await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(route === 'home' ? '/' : '/' + route)
    await expect(page.locator('.world canvas')).toHaveCount(1)
    await expect(page.locator('.map-status')).toHaveCount(0)
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [360, 800],
      [768, 1024],
      [1280, 800],
      [1920, 1080],
      [740, 360],
    ]) {
      await page.setViewportSize({ width, height })
      // MapLibre resizes its canvas in a ResizeObserver after the layout changes.
      await expect
        .poll(() =>
          page.locator('.world').evaluate((world) => {
            const canvas = world.querySelector('canvas')!
            return (
              Math.abs(canvas.width - world.clientWidth) <= 1 &&
              Math.abs(canvas.height - world.clientHeight) <= 1
            )
          }),
        )
        .toBe(true)
      const target =
        route === 'atlas'
          ? page.getByRole('button', { name: 'Add a journey' })
          : page.getByRole('link', { name: 'Create account' })
      await expect(target).toBeInViewport({ ratio: 1 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      if (width === 1440 || width === 390) {
        await page.waitForTimeout(1700)
        await page.screenshot({
          path: 'docs/screenshots/' + route + '/' + width + 'x' + height + '.jpg',
          quality: 90,
        })
      }
    }
    if (route !== 'demo') {
      const sphere = page.locator('.sphere')
      const size = await sphere.evaluate((el) => el.clientWidth)
      await page.getByRole('button', { name: 'Zoom in' }).click()
      await expect.poll(() => sphere.evaluate((el) => el.clientWidth)).toBeGreaterThan(size)
      await page.getByRole('button', { name: 'World view' }).click()
      await expect.poll(() => sphere.evaluate((el) => el.clientWidth)).toBe(size)
      if (route === 'atlas') await expect(page.locator('.annotation.print')).toHaveCount(0)
      else {
        expect(await page.locator('.annotation.print').count()).toBeLessThanOrEqual(3)
        await expect(page.locator('.landing-demo')).toBeVisible()
      }
    }
    expect(issues).toEqual([])
  })
}
