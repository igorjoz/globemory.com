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
async function capture(page: Page, section: string) {
  const { width, height } = page.viewportSize()!
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  await page.screenshot({
    path: 'docs/screenshots/' + section + '/' + width + 'x' + height + '.jpg',
    quality: 90,
  })
}
async function pick(page: Page, query: string, name: string) {
  await page.getByLabel('Find a place').fill(query)
  const result = page.locator('.place-results button').filter({ hasText: name }).first()
  await expect(result).toBeVisible()
  await result.click()
}
test('Italy, lost response, three stops, two sessions and stale edits', async ({
  page,
  browser,
}) => {
  // Software WebGL can block input while the globe switches between route and world views.
  page.setDefaultTimeout(30000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('Failed to load resource'))
      errors.push(msg.text())
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/atlas')
  await page.getByRole('button', { name: /Mark countries/ }).click()
  await page.getByLabel('Find a country').fill('Italy')
  const italy = page.locator('.country-list button').filter({ hasText: 'Italy' })
  await italy.click()
  await italy.click()
  await button(page, 'Add a journey').click()
  await page.getByLabel('Journey name').fill('Lake Como')
  await page.getByLabel('Start date').fill('2025-06-07')
  await pick(page, 'Mediolan', 'Milan')
  await button(page, 'Add another place').click()
  await pick(page, 'Como', 'Lombardy')
  await button(page, 'Add another place').click()
  await pick(page, 'Bellagio', 'Bellagio')
  await capture(page, 'journey-editor')
  await page.route(
    '**/v1/trips',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await button(page, 'Save journey').click()
  await expect(page.getByRole('alert')).toContainText('Try again')
  await button(page, 'Save journey').click()
  await expect(page.locator('.journey-detail strong')).toHaveText(['Milan', 'Como', 'Bellagio'])
  await expect(page.locator('.map-status,.start-fallback')).toHaveCount(0)
  await capture(page, 'journey')
  await page.setViewportSize({ width: 390, height: 844 })
  await capture(page, 'journey')
  const numbers = page.locator('.journey-number:visible')
  await expect(numbers).toHaveText(['1', '2', '3'])
  await button(page, 'World view').click()
  await expect(numbers).toHaveCount(0)
  await expect(page.locator('.journey-detail strong')).toHaveText(['Milan', 'Como', 'Bellagio'])
  await page.reload()
  await expect(page.locator('.country-stats strong')).toHaveText(['1', '1', '1', '3'])
  await page.locator('.country-trip button').click()
  await expect(numbers).toHaveText(['1', '2', '3'])
  await button(page, 'Edit journey').click()
  await capture(page, 'journey-editor')
  const other = await browser.newPage({
    baseURL: origin,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  })
  try {
    await other.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await signIn(other)
    await other.goto('/atlas')
    await other.getByText('Milan → Como → Bellagio').click()
    await button(other, 'Edit journey').click()
    await button(other, 'Move Como up').click()
    await other.getByText('Add a note').first().click()
    await other.getByLabel('Note for Como').fill('Take the ferry.')
    await button(other, 'Save journey').click()
    await expect(other.locator('.journey-detail strong')).toHaveText(['Como', 'Milan', 'Bellagio'])
    await page.getByLabel('Journey name').fill('My draft')
    await button(page, 'Save journey').click()
    await expect(page.getByRole('alert')).toContainText('changed')
    await expect(page.getByLabel('Journey name')).toHaveValue('My draft')
    await button(page, 'Reload journeys').click()
    await page.getByText('Como → Milan → Bellagio').click()
    await expect(page.getByText('Take the ferry.')).toBeVisible()
    await button(page, 'Delete journey').click()
    await button(page, 'Cancel').click()
    await button(page, 'Delete journey').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete journey' }).click()
    await expect(italy).toContainText('Year unknown')
    await italy.click()
    await button(page, 'Remove country').click()
    await button(page, 'Done').click()
    await expect(page.getByText('Where have you been?')).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await other.close()
  }
})

test('plans, manual coordinates, repeated visits and multi-country journeys without WebGL', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas')
  await button(page, 'Want to visit').click()
  await page.getByLabel('Find a destination').fill('Japan')
  const japan = page.locator('.plan-list button').filter({ hasText: 'Japan' })
  await japan.click()
  await page.getByLabel('Trip ideas').fill('Walk the Nakasendo trail')
  await button(page, 'Save plan').click()
  await expect(japan).toContainText('Walk the Nakasendo trail')
  await button(page, 'Visited').click()
  await expect(page.getByText('Where have you been?')).toBeVisible()
  await page.getByRole('button', { name: /Add a journey/ }).click()
  await page.getByLabel('Journey name').fill('A return visit')
  await page.getByLabel('Start date').fill('2024-06-01')
  await page.keyboard.press('Escape')
  await button(page, 'Keep editing').click()
  await button(page, 'Enter manually').click()
  await page.getByLabel('Place name').fill('Magome')
  await page.getByRole('combobox', { name: 'Country' }).selectOption('JPN')
  await page.getByLabel('Latitude').fill('35.5')
  await page.getByLabel('Longitude').fill('137.56')
  await button(page, 'Add place').click()
  await button(page, 'Save journey').click()
  await expect(page.locator('.journey-detail strong')).toHaveText(['Magome'])
  await button(page, 'Edit journey').click()
  for (let i = 0; i < 2; i++) {
    await button(page, 'Add another place').click()
    await pick(page, 'Milano', 'Milan')
  }
  await page.getByLabel('Start date').fill('2025-06-01')
  await page.getByText('End date & journey type').click()
  await page.getByLabel('End date', { exact: true }).fill('2025-06-20')
  await page.getByRole('combobox', { name: 'Journey type' }).selectOption('Holiday')
  await button(page, 'Save journey').click()
  await expect(page.locator('.journey-detail')).toContainText('Holiday')
  await button(page, 'Your travels').click()
  await expect(page.locator('.country-stats strong')).toHaveText(['2', '2', '1', '2'])
  await expect(button(page, '2024')).toHaveCount(0)
  await button(page, 'Want to visit').click()
  await button(page, 'Completed').click()
  await japan.click()
  await expect(page.getByLabel('Trip ideas')).toHaveValue('Walk the Nakasendo trail')
  await button(page, 'Reopen plan').click()
  await expect(japan).toContainText('Planned')
  await japan.click()
  await button(page, 'Delete plan').click()
  await page
    .getByRole('dialog', { name: 'Delete plan' })
    .getByRole('button', { name: 'Delete plan' })
    .click()
  await expect(japan).toHaveCount(0)
})

test('phone uploads survive a lost response and open on another device without WebGL', async ({
  page,
  browser,
}) => {
  page.setDefaultTimeout(45000)
  test.setTimeout(240000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/atlas')
  await page
    .getByRole('button', { name: /Add a journey/i })
    .first()
    .click()
  await page.getByLabel('Journey name').fill('Postcards')
  await page.getByLabel('Start date').fill('2025-06-07')
  await pick(page, 'Milan', 'Milan')
  await button(page, 'Add another place').click()
  await pick(page, 'Como', 'Lombardy')
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles(['public/photos/1.webp', 'public/photos/2.webp'])
  await page.getByLabel('Move selected photo').last().selectOption({ index: 1 })
  await button(page, 'Cover').last().click()
  await page.route(
    '**/stops/*/photos?cover=1',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await button(page, 'Save journey').click()
  await button(page, 'Retry').click()
  await expect(page.locator('.photo-uploads')).toHaveCount(0)
  await expect(button(page, 'Open journey Postcards')).toBeVisible()
  await expect(page.locator('.stop-photos img')).toHaveCount(2)
  await expect(page.locator('.stop-photos').last()).toContainText('Cover')
  await page.screenshot({ path: 'test-results/photos-mobile.png' })
  await button(page, 'Open Como photo 1').click()
  await button(page, 'Previous photo').click()
  await button(page, 'Set as cover').click()
  await expect(button(page, 'Cover')).toBeVisible()
  await page.keyboard.press('Escape')
  const other = await browser.newPage({ baseURL: origin })
  try {
    await signIn(other)
    await other.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await other.goto('/atlas')
    await other.locator('.country-trip button').click()
    await button(other, 'Open Milan photo 1').click()
    await expect(other.locator('.viewer-stage img')).toHaveJSProperty('complete', true)
    expect(
      await other
        .locator('.viewer-stage img')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0)
    await other.getByLabel('Move photo to').selectOption({ index: 1 })
    await expect(other.locator('.private-viewer p')).toContainText('Como')
    other.on('dialog', (d) => d.accept())
    for (let i = 0; i < 2; i++) {
      await button(other, 'Delete photo').click()
      await expect(other.locator('.private-viewer')).toHaveCount(0)
      if (!i) await button(other, 'Open Como photo 1').click()
    }
    await expect(other.locator('.stop-photos img')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.country-trip button')).toBeVisible()
    await expect(page.locator('.annotation.print')).toHaveCount(0)
  } finally {
    await other.close()
  }
})

test('HEIC preview, save and reopen from the list', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      return kind.startsWith('webgl') ? null : Reflect.apply(context, this, [kind, ...args])
    } as typeof context
  })
  await page.goto('/atlas')
  await page
    .getByRole('button', { name: /Add a journey/i })
    .first()
    .click()
  await page.getByLabel('Journey name').fill('HEIC')
  await page.getByLabel('Start date').fill('2025-06-07')
  await pick(page, 'Milan', 'Milan')
  await page.locator('input[type=file]').setInputFiles('server/test/sample.heic')
  await expect(page.locator('.photo-preview img')).toHaveJSProperty('naturalWidth', 42)
  await button(page, 'Save journey').click()
  await expect(button(page, 'Open Milan photo 1')).toBeVisible()
  await page.reload()
  await page.locator('.country-trip button').click()
  await button(page, 'Open Milan photo 1').click()
  await expect(page.locator('.viewer-stage img')).toHaveJSProperty('naturalHeight', 60)
})

test('a place alone is enough to create and edit a journey', async ({ page }) => {
  await page.goto('/atlas')
  await page
    .getByRole('button', { name: /Add a journey/i })
    .first()
    .click()
  await pick(page, 'Milan', 'Milan')
  const heading = page.locator('.journey-detail h1')
  const name = page.getByLabel('Journey name')
  const date = page.getByLabel('Start date')
  await button(page, 'Save journey').click()
  await expect(heading).toHaveText('Milan')
  await button(page, 'Edit journey').click()
  await expect(name).toHaveValue('')
  await expect(date).toHaveValue('')
  await name.fill('Weekend')
  await date.fill('2025-03-01')
  await button(page, 'Save journey').click()
  await expect(heading).toHaveText('Weekend')
  await button(page, 'Edit journey').click()
  await name.fill('')
  await date.fill('')
  await button(page, 'Save journey').click()
  await expect(heading).toHaveText('Milan')
  const [trip] = await (await page.request.get('/api/v1/trips')).json()
  expect(trip).not.toHaveProperty('title')
  expect(trip).not.toHaveProperty('startDate')
})
