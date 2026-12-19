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
            { countryCode: 'ITA', name: 'Milan', position: [9, 45] },
            { countryCode: 'FRA', name: 'Paris', position: [2, 48] },
          ],
        },
      })
    ).ok(),
  ).toBe(true)
}
test('statistics, year filters, undated countries and returning from journeys without WebGL', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await seed(page)
  await page.goto('/atlas')
  await page.locator('.country-stats').click()
  const panel = page.locator('.travel-stats')
  await expect(panel.locator('.travel-hero')).toContainText('3 / 240')
  const area = await panel.locator('.travel-area strong').innerText()
  await panel.locator('.travel-unknown').click()
  await button(page, 'Japan').click()
  await page.getByLabel('Visit year', { exact: true }).fill('2023')
  await button(page, 'Add year').click()
  await button(page, 'Done').click()
  await panel.locator('.country-back').click()
  await expect(panel.locator('.travel-area strong')).toHaveText(area)
  await expect(panel.locator('.travel-unknown')).toHaveCount(0)
  await expect(panel.locator('.travel-line button').last()).toHaveAccessibleName(/2024.*3$/)
  await panel.getByRole('button', { name: /2024.*New countries 1.*Return visits 1/ }).click()
  await expect(panel.locator('.travel-hero')).toContainText('2 / 240')
  await panel.locator('.travel-counts button').nth(1).click()
  await button(page, 'Summer').click()
  await page.locator('.journey-detail .country-back').click()
  await panel.locator('.country-back').click()
  await expect(panel.locator('select')).toHaveValue('2024')
  await panel.locator('.travel-continents button').filter({ hasText: 'Europe' }).click()
  await expect(panel.locator('.travel-row')).toHaveCount(2)
  await button(page, 'Visited').first().click()
  await expect(page.locator('.country-stats strong').first()).toHaveText('2')
})
for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [320, 568],
]) {
  test('atlas statistics ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    if (width < 500)
      await page.addInitScript(() => localStorage.setItem('globemory-language', 'pl'))
    await seed(page)
    await page.goto('/atlas')
    await page.locator('.atlas-modes button').last().click()
    await expect(page.locator('.travel-heading')).toContainText(
      width < 500 ? 'Twój świat' : 'Your world',
    )
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1000)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({
      path: 'docs/screenshots/statistics/' + width + 'x' + height + '.jpg',
      quality: 90,
    })
    await page.locator('.travel-continents button').first().click()
    await expect(page.locator('.travel-row')).toHaveCount(2)
  })
}
test('dark mode, empty atlas, plans and ready photo count after upload and deletion', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await button(page, 'Dark mode').click()
  await button(page, 'Statistics').click()
  const panel = page.locator('.travel-stats')
  await expect(panel.locator('.travel-hero')).toContainText('0 / 240')
  await expect(panel.locator('.travel-wish')).toContainText('Add a destination')
  await seed(page)
  await page.reload()
  await button(page, 'Statistics').click()
  await expect(page.locator('main.night')).toBeVisible()
  await panel.locator('.travel-counts button').nth(1).click()
  await button(page, 'Summer').click()
  await page.locator('.stop-photos input[type=file]').first().setInputFiles('public/photos/1.webp')
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  await page.locator('.journey-detail .country-back').click()
  await panel.locator('.country-back').click()
  const photoCount = panel.locator('.travel-counts button').last()
  await expect(photoCount).toContainText('1')
  await photoCount.click()
  await panel.locator('.photo-grid button').click()
  await expect(page.locator('.viewer-stage img')).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Delete photo').click()
  await expect(page.locator('.viewer-stage')).toHaveCount(0)
  await page.locator('.journey-detail .country-back').click()
  await panel.locator('.country-back').click()
  await expect(photoCount).toContainText('0')
})
