import { test, expect, type Page } from '@playwright/test'
const headers = { Origin: 'http://127.0.0.1:4173' }
const marks = '/api/v1/country-marks'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const row = (page: Page, name: string) =>
  page.locator('.country-list button').filter({ hasText: name })
async function clear(page: Page) {
  const res = await page.request.get(marks)
  for (const entry of await res.json()) {
    const response = await page.request.delete(marks + '/' + entry.country.code, {
      headers: { ...headers, 'If-Match': '"' + entry.version + '"' },
    })
    expect(response.status()).toBe(204)
  }
}
async function login(page: Page) {
  const res = await page.request.post('/api/auth/sign-in/email', {
    headers,
    data: { email: 'alice@example.test', password: 'screenshots-only' },
  })
  expect(res.status()).toBe(200)
}
let started: number
test.beforeEach(async ({ page }) => {
  started = Date.now()
  await login(page)
  await clear(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'))
})
test.afterEach(async ({ page }) => clear(page))

async function addYear(page: Page, year: number) {
  await page.getByLabel('Visit year', { exact: true }).fill(String(year))
  await button(page, 'Add year').click()
  await expect(button(page, 'Edit ' + year)).toBeVisible()
}
async function screenshot(page: Page, section: string) {
  const { width, height } = page.viewportSize()!
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  await page.waitForTimeout(600)
  await page.screenshot({
    path: 'docs/screenshots/' + section + '/' + width + 'x' + height + '.jpg',
    quality: 90,
  })
}
for (const webgl of [true, false]) {
  test(
    'five countries, multiple years and reload ' + (webgl ? 'with globe' : 'without WebGL'),
    async ({ page, browser }) => {
      if (!webgl)
        await page.addInitScript(() => {
          HTMLCanvasElement.prototype.getContext = () => null
        })
      await page.setViewportSize(webgl ? { width: 1440, height: 900 } : { width: 360, height: 800 })
      await page.goto('/atlas')
      await page.getByRole('button', { name: 'Mark countries' }).click()
      const search = page.getByRole('searchbox')
      await search.fill('zzzz')
      await expect(page.getByText('No matches.', { exact: false })).toBeVisible()
      for (const name of ['Poland', 'Italy', 'France', 'Japan', 'Brazil']) {
        await search.fill(name === 'Italy' ? 'ITA' : name)
        await row(page, name).first().click()
      }
      await expect(button(page, 'Done')).toBeEnabled()
      const elapsed = Date.now() - started
      console.log('Five marks including sign-in, ms', elapsed)
      await search.fill('')
      await button(page, 'Visited').click()
      await expect(page.locator('.country-list li')).toHaveCount(5)
      await row(page, 'Italy').click()
      await addYear(page, 2019)
      await addYear(page, 2024)
      await button(page, 'Countries').click()
      await row(page, 'Japan').click()
      await addYear(page, 2024)
      await button(page, 'Countries').click()
      await expect(button(page, 'Done')).toBeEnabled()
      if (webgl) await screenshot(page, 'mark-countries')
      await button(page, 'Done').click()
      await page.reload()
      const stats = page.locator('.country-stats strong')
      await expect(stats).toHaveText(['5', '3'])
      await expect(button(page, 'Add a journey')).toHaveCount(1)
      await expect(button(page, 'Mark countries')).toHaveCount(1)
      await expect(row(page, 'Italy')).toContainText('2019, 2024')
      if (webgl) {
        await expect(page.locator('.map-status')).toHaveCount(0)
        await screenshot(page, 'my-travels')
        await page.setViewportSize({ width: 390, height: 844 })
        await screenshot(page, 'my-travels')
        await button(page, 'Mark countries').click()
        await button(page, 'Visited').click()
        await screenshot(page, 'mark-countries')
        await page.locator('.journal-grip').click()
        await expect(search).toBeHidden()
        await page.locator('.journal-grip').click()
        await button(page, 'Done').click()
      }
      await button(page, '2019').click()
      await expect(stats).toHaveText(['1', '1'])
      await button(page, '2024').click()
      await expect(stats).toHaveText(['2', '2'])
      await expect(row(page, 'Italy')).not.toContainText('2019')
      await row(page, 'Italy').click()
      await button(page, 'Edit 2019').click()
      await page.getByLabel('Visit year', { exact: true }).fill('2018')
      await button(page, 'Save year').click()
      await button(page, 'Remove 2018').click()
      await button(page, 'Remove 2024').click()
      await button(page, 'Done').click()
      await expect(stats).toHaveText(['1', '1'])
      await button(page, 'All time').click()
      await expect(row(page, 'Italy')).toContainText('Year unknown')
      await row(page, 'Italy').click()
      await button(page, 'Remove country').click()
      await button(page, 'Done').click()
      await expect(stats).toHaveText(['4', '3'])
      const phone = await browser.newPage({
        baseURL: headers.Origin,
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      })
      try {
        await phone.addInitScript(() => {
          HTMLCanvasElement.prototype.getContext = () => null
        })
        await login(phone)
        await phone.goto('/atlas')
        await expect(phone.locator('.country-stats strong')).toHaveText(['4', '3'])
        await row(phone, 'Japan').tap()
        await button(phone, 'Remove country').tap()
        await phone.getByRole('dialog').getByRole('button', { name: 'Remove country' }).tap()
        await button(phone, 'Done').tap()
        await row(page, 'Japan').click()
        await page.getByLabel('Visit year', { exact: true }).fill('2023')
        await button(page, 'Add year').click()
        await expect(page.getByRole('alert')).toContainText('changed on another device')
        await expect(stats).toHaveText(['3', '2'])
      } finally {
        await phone.close()
      }
    },
  )
}

test('map click, independent writes, retry and lost response', async ({ page }) => {
  await page.goto('/atlas')
  await page.getByRole('button', { name: 'Mark countries' }).click()
  await expect(page.locator('.map-status')).toHaveCount(0)
  const canvas = page.locator('.world canvas')
  const box = (await canvas.boundingBox())!
  // The initial camera looks at 12E, 36N. Move north onto the Italian peninsula.
  const point = {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2 - page.viewportSize()!.width * 0.033,
  }
  await page.mouse.move(point.x, point.y)
  await expect(page.locator('.hint')).toContainText('Italy', { timeout: 3500 })
  await page.mouse.click(point.x, point.y)
  await expect(page.locator('.mark-status')).toContainText('Saved · Italy')
  await page.mouse.click(point.x, point.y)
  await expect(page.locator('.visit-years h2')).toHaveText('Italy')
  await button(page, 'Countries').click()
  await page.route('**/country-marks/POL', (route) => route.abort(), { times: 1 })
  await row(page, 'Poland').click()
  await expect(page.getByRole('alert')).toContainText('Poland')
  await page.route(
    '**/country-marks/JPN',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await row(page, 'Japan').click()
  await button(page, 'Try again').click()
  await button(page, 'Done').click()
  await page.reload()
  await expect(page.locator('.country-stats strong')).toHaveText(['3', '2'])
})

test('topography loads on approach and detailed country clicks survive a terrain outage', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  let tiles = 0,
    ranges = 0
  page.on('response', (response) => {
    if (response.url().endsWith('.pmtiles') && response.status() === 206) ranges++
  })
  await page.route('**/api/v1/terrain/**', (route) => {
    tiles++
    return route.abort()
  })
  await page.goto('/atlas')
  const canvas = page.locator('.world canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
  expect([tiles, ranges]).toEqual([0, 0])
  const box = (await canvas.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.click(x, y - page.viewportSize()!.width * 0.033)
  for (let i = 0; i < 4; i++) {
    await button(page, 'Zoom in').click()
    await page.waitForTimeout(450)
  }
  await expect.poll(() => ranges).toBeGreaterThan(1)
  await expect.poll(() => tiles).toBeGreaterThan(0)
  await expect(page.locator('.terrain-credit')).toBeVisible()
  await page.getByRole('button', { name: 'Mark countries' }).click()
  await page.mouse.move(x, y)
  await expect(page.locator('.hint')).toContainText('Italy')
  await page.mouse.click(x, y)
  await expect(page.locator('.mark-status')).toContainText('Saved · Italy')
  await button(page, 'Dark mode').click()
  await expect(canvas).toBeVisible()
  await button(page, 'World view').click()
  await expect(page.locator('.terrain-credit')).toBeHidden()
  expect(errors).toEqual([])
})
