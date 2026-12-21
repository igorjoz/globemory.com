import { test, expect, type Page } from '@playwright/test'

const origin = 'http://127.0.0.1:4173'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function signIn(page: Page) {
  const res = await page.request.post('/api/auth/sign-in/email', {
    headers: { origin },
    data: { email: 'alice@example.test', password: 'screenshots-only' },
  })
  expect(res.status()).toBe(200)
  await page.emulateMedia({ reducedMotion: 'reduce' })
}
async function clear(page: Page) {
  for (const collection of ['trips', 'country-marks', 'country-plans']) {
    const path = '/api/v1/' + collection
    for (const entry of await (await page.request.get(path)).json()) {
      const id = entry.id ?? entry.code ?? entry.country.code
      const result = await page.request.delete(path + '/' + id, {
        headers: { origin, 'If-Match': JSON.stringify(entry.version) },
      })
      expect(result.status()).toBe(204)
    }
  }
}
test.beforeEach(async ({ page }) => {
  await signIn(page)
  await clear(page)
})
test.afterEach(async ({ page }) => clear(page))
async function seed(page: Page) {
  for (const [code, years] of Object.entries({ ITA: [2022, 2024], JPN: [] })) {
    expect(
      (
        await page.request.put('/api/v1/country-marks/' + code, {
          headers: { origin },
          data: { years },
        })
      ).ok(),
    ).toBe(true)
  }
  expect(
    (
      await page.request.post('/api/v1/trips', {
        headers: { origin },
        data: {
          title: 'Summer',
          startDate: '2024-07-01',
          stops: [
            { countryCode: 'ITA', name: 'Milan', position: [9.19, 45.46] },
            { countryCode: 'FRA', name: 'Paris', position: [2.35, 48.86] },
          ],
        },
      })
    ).ok(),
  ).toBe(true)
}
test('private memories, return to search and album without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await seed(page)
  await page.goto('/atlas')
  await button(page, 'Search').click()
  const query = page.getByRole('searchbox')
  await query.fill('paris')
  await page.locator('.memory-link').filter({ hasText: 'Paris' }).click()
  await button(page, 'Favorite trip').click()
  await expect(button(page, 'Favorite trip')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.stop-photos input[type=file]').last().setInputFiles('public/photos/1.webp')
  await page.locator('.stop-photos img').click()
  await expect(page.locator('.viewer-stage img')).toBeVisible()
  await page.keyboard.press('Escape')
  await button(page, 'Replay this journey').click()
  await button(page, 'Pause').click()
  await expect(page.locator('.memory-player h2')).toHaveText('Milan')
  await button(page, 'Next').click()
  await expect(page.locator('.memory-player h2')).toHaveText('Paris')
  await button(page, 'Open story').click()
  await expect(page.locator('.memory-story h2')).toHaveText(['Milan', 'Paris'])
  await page.keyboard.press('Escape')
  await button(page, 'Exit replay').click()
  await button(page, 'Your travels').click()
  await expect(query).toHaveValue('paris')
  await button(page, 'Back').click()
  await page.reload()
  await button(page, 'Favorites only').click()
  await expect(page.locator('.country-trip')).toHaveCount(1)
  await button(page, 'Album').click()
  await button(page, '2024').click()
  await page.getByLabel('Month', { exact: true }).selectOption('6')
  await expect(page.locator('.memory-browser .photo-grid img')).toHaveCount(0)
  await page.getByLabel('Month', { exact: true }).selectOption('7')
  await page.locator('.photo-grid img').click()
  await button(page, 'View journey').click()
  await button(page, 'Your travels').click()
  await expect(page.locator('.memory-browser .photo-grid img')).toBeVisible()
  await expect(page.getByLabel('Month', { exact: true })).toHaveValue('7')
  await button(page, 'Back').click()
  await button(page, 'Countries').click()
  await page.locator('.summary-list button').filter({ hasText: 'Italy' }).click()
  await expect(page.locator('.memory-browser .photo-grid img')).toHaveCount(0)
  await button(page, 'Replay this country').click()
  await expect(page.locator('.memory-player')).toContainText('Italy')
  await button(page, 'Exit replay').click()
  await button(page, 'Back').click()
  await button(page, 'Replay journeys').click()
  await button(page, 'Next').click()
  await expect(page.locator('.memory-player')).toContainText('End of replay')
  await button(page, 'Exit replay').click()
  await expect(button(page, 'Favorites only')).toHaveAttribute('aria-pressed', 'true')
})
test('replay on the globe and restore the mobile sheet', async ({ page }) => {
  await seed(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/atlas')
  await expect(page.locator('.country-trip')).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'docs/screenshots/memories/atlas.jpg', quality: 90 })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.journal-sheet')).toHaveAttribute('data-position', '1')
  await button(page, 'Search').click()
  await page.getByRole('searchbox').fill('Milan')
  await page.locator('.memory-link').filter({ hasText: 'Milan' }).click()
  await page.locator('.journey-detail').getByRole('button', { name: 'Replay this journey' }).click()
  await button(page, 'Pause').click()
  // Software rendering may finish a step while the browser is dispatching the pause click.
  if ((await page.locator('.memory-player h2').innerText()) === 'Milan')
    await button(page, 'Next').click()
  await expect(page.locator('.memory-player h2')).toHaveText('Paris')
  await expect(page.locator('.journey-number')).toHaveText(['1', '2'])
  await expect(page.locator('.journey-number.selected-stop')).toHaveText('2')
  await page.screenshot({ path: 'docs/screenshots/memories/replay.jpg', quality: 90 })
  await button(page, 'Exit replay').click()
  await expect(page.locator('.journal-sheet')).toHaveAttribute('data-position', '2')
  await button(page, 'Your travels').click()
  await expect(page.getByRole('searchbox')).toHaveValue('Milan')
  await button(page, 'Back').click()
  await expect(page.locator('.journal-sheet')).toHaveAttribute('data-position', '1')
  await expect(button(page, 'Add a journey')).toHaveCount(1)
  await page.screenshot({ path: 'docs/screenshots/memories/mobile.jpg', quality: 90 })
})

test('changing and deleting a journey refreshes search, album and country counts', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await seed(page)
  await page.goto('/atlas')
  await button(page, 'Search').click()
  const query = page.getByRole('searchbox')
  await query.fill('Summer')
  await page.locator('.memory-link').click()
  await button(page, 'Edit journey').click()
  await page.getByLabel('Journey name').fill('Postcards')
  await button(page, 'Save journey').click()
  await expect(page.locator('.journey-detail h1')).toHaveText('Postcards')
  await page.locator('.stop-photos input[type=file]').last().setInputFiles('public/photos/1.webp')
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  await button(page, 'Your travels').click()
  await expect(page.locator('.memory-link')).toHaveCount(0)
  await button(page, 'Back').click()
  await button(page, 'Album').click()
  await expect(page.locator('.memory-link')).toContainText('Postcards')
  await page.locator('.photo-grid img').click()
  await button(page, 'Open story').click()
  await expect(page.locator('.memory-story h1')).toHaveText('Postcards')
  await page.locator('.memory-story header img').click()
  await expect(page.locator('.memory-story .viewer-stage img')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.memory-story .viewer-stage')).toHaveCount(0)
  await expect(page.locator('.memory-story')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.memory-story')).toHaveCount(0)
  await button(page, 'View journey').click()
  await button(page, 'Delete journey').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete journey' }).click()
  await expect(page.locator('.memory-browser .photo-grid img')).toHaveCount(0)
  await expect(page.locator('.memory-browser')).toContainText('No photos')
  await button(page, 'Back').click()
  await expect(page.locator('.country-stats strong')).toHaveText(['2', '2'])
  await expect(page.locator('.summary-list')).not.toContainText('France')
})

test('Polish undated memory without photos on a narrow phone', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    localStorage.setItem('globemory-language', 'pl')
  })
  await page.setViewportSize({ width: 320, height: 568 })
  const saved = await page.request.post('/api/v1/trips', {
    headers: { origin },
    data: { stops: [{ countryCode: 'POL', name: 'Łódź', position: [19.46, 51.77] }] },
  })
  expect(saved.ok()).toBe(true)
  await page.goto('/atlas')
  await button(page, 'Bez daty').click()
  await page.locator('.memory-daily').click()
  await expect(page.locator('.memory-story h1')).toHaveText('Łódź')
  await expect(page.locator('.memory-story img')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page, 'Szukaj').click()
  await page.getByRole('searchbox').fill('lodz')
  await page.locator('.memory-link').first().click()
  await button(page, 'Odtwórz podróż').click()
  await expect(page.locator('.memory-player h2')).toHaveText('Łódź')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('one photo at one stop appears once with its note and opens the viewer', async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  const saved = await page.request.post('/api/v1/trips', {
    headers: { origin },
    data: {
      startDate: '2026-12-17',
      stops: [
        { countryCode: 'POL', name: 'Gdańsk', position: [18.65, 54.35], note: 'Evening walk' },
      ],
    },
  })
  expect(saved.ok()).toBe(true)
  await page.goto('/atlas')
  await page.locator('.country-trip button').click()
  await page.locator('.stop-photos input[type=file]').last().setInputFiles('public/photos/1.webp')
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  await button(page, 'Your travels').click()
  await page.locator('.memory-daily').click()
  const story = page.locator('.memory-story')
  await expect(story.locator('img')).toHaveCount(1)
  await expect(story.locator('h1')).toHaveText('Gdańsk')
  await expect(story.locator('section')).toHaveCount(0)
  await expect(story.locator('.memory-place')).toHaveText('Poland')
  await expect(story.locator('p')).toHaveText('Evening walk')
  await story.locator('img').evaluate((img: HTMLImageElement) => img.decode())
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(story.locator('.text-action')).toBeInViewport()
    expect(await story.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath('single-' + width + '.png') })
  }
  await story.locator('header img').click()
  await expect(story.locator('.viewer-stage img')).toBeVisible()
  await page.keyboard.press('Escape')
  await story.locator('.text-action').click()
  await expect(page.locator('.journey-detail h1')).toHaveText('Gdańsk')
})
