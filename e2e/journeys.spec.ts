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
  await button(page, 'Show full journey').click()
  await expect(numbers).toHaveCount(3)
  await expect(page.locator('.journey-detail strong')).toHaveText(['Milan', 'Como', 'Bellagio'])
  await page.reload()
  await expect(page.locator('.country-stats strong')).toHaveText(['1', '1', '1', '3'])
  await page.locator('.country-trip button').click()
  await expect(numbers).toHaveText(['1', '2', '3'])
  await page.locator('.journal-grip').click()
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
    await page.locator('.journal-grip').click()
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
  const ideas =
    'Walk the Nakasendo trail'.padEnd(5000, '.') + '\n\n' + 'Hike '.repeat(1000).trim() + '!'
  await page.getByLabel('Trip ideas').fill(ideas)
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
  await expect(page.getByLabel('Trip ideas')).toHaveValue(ideas)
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
  await expect(page.locator('.journey-detail h1')).toHaveText('Postcards')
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

test('gallery import creates a route, extends it and skips duplicates without WebGL', async ({
  page,
}) => {
  const { default: sharp } = await import('sharp')
  const make = async (name: string, day: string, lat: string, lon: string) => ({
    name: name + '.jpg',
    mimeType: 'image/jpeg',
    buffer: await sharp({ create: { width: 160, height: 120, channels: 3, background: 'teal' } })
      .withExif({
        IFD2: { DateTimeOriginal: '2025:06:' + day + ' 23:45:00' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '45/1 ' + lat + ' 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '9/1 ' + lon + ' 0/1',
        },
      })
      .jpeg()
      .toBuffer(),
  })
  const milan = await make('Milan', '07', '28/1', '11/1')
  const como = await make('Como', '09', '48/1', '5/1')
  const bellagio = await make('Bellagio', '09', '59/1', '16/1')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, ...args])
    } as typeof original
  })
  await page.goto('/atlas')
  const load = async (files: (typeof milan)[]) => {
    const picker = page.waitForEvent('filechooser')
    await button(page, 'Add photos').click()
    await (await picker).setFiles(files)
    await expect(page.locator('.import-stop').first()).toBeVisible()
  }
  await load([como, milan])
  await page.screenshot({ path: 'test-results/import.png' })
  await expect(page.getByLabel('Journey name')).toHaveValue('Milan – Como')
  await expect(page.getByLabel('Start date')).toHaveValue('2025-06-07')
  await expect(page.locator('.import-stop')).toHaveCount(2)
  expect(await page.locator('.photo-import').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(
    true,
  )
  expect(await (await page.request.get('/api/v1/trips')).json()).toEqual([])
  await button(page, 'Create journey').click()
  await expect(page.locator('.stop-photos img')).toHaveCount(2)
  await page.reload()
  await load([bellagio, como])
  await expect(page.locator('.photo-import')).toContainText('Already added')
  const [original] = await (await page.request.get('/api/v1/trips')).json()
  const changed = await page.request.put('/api/v1/trips/' + original.id, {
    headers: { origin, 'If-Match': JSON.stringify(original.version) },
    data: {
      title: 'Edited elsewhere',
      startDate: original.startDate,
      endDate: original.endDate,
      coverPhotoId: original.coverPhotoId,
      stops: original.stops.map(
        (s: { id: string; geonameId: number; place: { name: string; position: number[] } }) => ({
          id: s.id,
          geonameId: s.geonameId,
          name: s.place.name,
          position: s.place.position,
          countryCode: 'ITA',
          note: 'Keep me',
        }),
      ),
    },
  })
  expect(changed.ok()).toBe(true)
  await button(page, 'Update journey').click()
  await expect(page.getByLabel('Journey name')).toHaveValue('Edited elsewhere')
  await page.route(
    '**/v1/trips/' + original.id,
    async (route) => {
      if (route.request().method() === 'PUT') expect((await route.fetch()).status()).toBe(200)
      await route.abort()
    },
    { times: 2 },
  )
  await button(page, 'Update journey').click()
  await expect(page.locator('.stop-photos img')).toHaveCount(3)
  await page.reload()
  await load([milan, como, bellagio])
  await button(page, 'Complete details').click()
  await expect(page.locator('.import-edit button').first()).toBeFocused()
  await button(page, 'Close').click()
  const trips = await (await page.request.get('/api/v1/trips')).json()
  expect(trips).toHaveLength(1)
  expect(trips[0].coverPhotoId).toBe(original.coverPhotoId)
  expect(trips[0].stops[0].note).toBe('Keep me')
  expect(trips[0].stops.map((s: { place: { name: string } }) => s.place.name)).toEqual([
    'Milan',
    'Como',
    'Bellagio',
  ])
})
test('gallery import places undated files manually, splits, merges and cancels', async ({
  page,
}) => {
  await page.goto('/atlas')
  await page
    .locator('.start-choices input[type=file]')
    .setInputFiles(['server/test/sample.heic', 'public/photos/1.webp'])
  await expect(button(page, 'Complete details')).toBeEnabled()
  await expect(page.getByLabel('Find a place')).toBeVisible()
  await pick(page, 'Milan', 'Milan')
  await expect(button(page, 'Create journey')).toBeEnabled()
  await page.locator('.import-strip button').first().click()
  await page.getByLabel('Move selected photo').selectOption('split')
  await expect(page.locator('.photo-import')).toContainText('Journeys 2')
  await page.getByLabel('Merge into').selectOption({ index: 1 })
  await expect(page.getByLabel('Merge into')).toHaveCount(0)
  await expect(page.locator('.import-stop')).toHaveCount(1)
  await expect(page.locator('.import-strip button')).toHaveCount(2)
  page.once('dialog', (dialog) => dialog.accept())
  await button(page, 'Close').click()
  await expect(page.locator('.photo-import')).toHaveCount(0)
  expect(await (await page.request.get('/api/v1/trips')).json()).toEqual([])
})

test.describe('Android gallery', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36',
    viewport: { width: 360, height: 800 },
  })
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await page.goto('/atlas')
  })
  async function camera(location = false, minute = '10') {
    const { default: sharp } = await import('sharp')
    const buffer = await sharp({
      create: { width: 42, height: 42, channels: 3, background: 'blue' },
    })
      .withExif({
        IFD2: { DateTimeOriginal: '2026:12:17 11:' + minute + ':00' },
        ...(location
          ? {
              IFD3: {
                GPSLatitude: '45/1 28/1 0/1',
                GPSLatitudeRef: 'N',
                GPSLongitude: '9/1 11/1 0/1',
                GPSLongitudeRef: 'E',
              },
            }
          : {}),
      })
      .jpeg()
      .toBuffer()
    return { name: 'original.jpg', mimeType: 'image/jpeg', buffer }
  }
  test('recovers a dated photo from Files, keeps title and sends nothing before save', async ({
    page,
  }) => {
    let lookups = 0,
      uploads = 0
    page.on('request', (req) => {
      if (req.url().endsWith('/places/reverse')) lookups++
      if (req.url().includes('/stops/') && req.method() === 'POST') uploads++
    })
    const picker = page.waitForEvent('filechooser')
    await button(page, 'Choose from files').click()
    const chooser = await picker
    expect(await chooser.element().getAttribute('accept')).toBeNull()
    await chooser.setFiles(await camera())
    await expect(page.getByText(/No GPS data/)).toBeVisible()
    await expect(page.getByText(/DCIM/)).toBeVisible()
    await expect(page.getByLabel('Find a place')).toBeVisible()
    await expect(page.getByText(/Confirm the location/)).toHaveCount(0)
    await expect(page.getByLabel('Start date')).toHaveValue('2026-12-17')
    expect(lookups).toBe(0)
    await page.screenshot({ path: 'test-results/gps-missing.png' })
    await page.locator('.import-title summary').click()
    await page.getByLabel('Journey name').fill('My weekend')
    await page.getByLabel('Choose photo again').setInputFiles(await camera(true))
    await expect(page.locator('.import-stop')).toContainText('Milan')
    await expect(page.getByLabel('Journey name')).toHaveValue('My weekend')
    expect(lookups).toBe(1)
    expect(uploads).toBe(0)
    await button(page, 'Create journey').click()
    await expect(page.locator('.stop-photos img')).toHaveCount(1)
    expect(uploads).toBe(1)
  })
  test('distinguishes no result and a lookup outage, then retries', async ({ page }) => {
    let calls = 0
    await page.route('**/v1/places/reverse', (route) => {
      calls++
      if (calls === 1) return route.fulfill({ status: 503, json: {} })
      return route.fulfill({
        json: route
          .request()
          .postDataJSON()
          .points.map((p: { id: string }) => ({ id: p.id, matches: [] })),
      })
    })
    await page.locator('.start-choices input[type=file]').setInputFiles('server/test/location.heic')
    await expect(page.getByText(/place search failed/)).toBeVisible()
    await button(page, 'Retry').click()
    await expect(page.getByText(/within 25 km/)).toBeVisible()
    await button(page, 'Enter manually').click()
    await expect(page.getByLabel('Latitude')).not.toHaveValue('')
  })
  test('replacing one thumbnail checks duplicates and keeps the remaining photos', async ({
    page,
  }) => {
    const located = await camera(true)
    await page
      .locator('.start-choices input[type=file]')
      .setInputFiles([located, await camera(false, '40'), await camera(false, '50')])
    await page.locator('.import-stop').last().locator('.import-strip button').first().click()
    await page.getByLabel('Choose photo again').setInputFiles(located)
    await expect(page.getByText('Repeated file')).toBeVisible()
    await expect(page.locator('.import-strip button')).toHaveCount(3)
    await expect(page.locator('.import-strip .skipped')).toHaveCount(1)
    await expect(page.getByLabel('Choose photo again')).toHaveCount(1)
    await expect(button(page, 'Complete details')).toBeEnabled()
  })
  test('requires confirmation of a time-based suggestion', async ({ page }) => {
    await page
      .locator('.start-choices input[type=file]')
      .setInputFiles([await camera(true), await camera(false, '25')])
    await expect(button(page, 'Complete details')).toBeEnabled()
    await page.getByRole('button', { name: /Use the place from photos/ }).click()
    await expect(button(page, 'Create journey')).toBeEnabled()
    await expect(page.locator('.import-stop')).toHaveCount(1)
    await expect(page.locator('.import-strip button')).toHaveCount(2)
  })
})

test('gallery import switches targets safely and retries a lost create response', async ({
  page,
}) => {
  const existing = []
  for (const name of ['First', 'Second']) {
    const res = await page.request.post('/api/v1/trips', {
      headers: { origin },
      data: {
        title: name,
        stops: [{ name, countryCode: 'ITA', position: [9, 45], note: 'preserve' }],
      },
    })
    expect(res.ok()).toBe(true)
    existing.push(await res.json())
  }
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page
    .locator('.start-choices input[type=file]')
    .first()
    .setInputFiles('server/test/sample.heic')
  await pick(page, 'Milan', 'Milan')
  for (const id of [existing[0].id, existing[1].id, existing[0].id, '']) {
    await page.locator('[data-target]').selectOption(id)
    await expect(button(page, id ? 'Update journey' : 'Create journey')).toBeVisible()
    await expect(page.locator('.import-stop')).toHaveCount(id ? 2 : 1)
  }
  const writes: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/v1/trips') && ['PUT', 'POST'].includes(r.method()))
      writes.push(r.method())
  })
  await page.route(
    '**/v1/trips',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await button(page, 'Create journey').click()
  await button(page, 'Try again').click()
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  const trips = await (await page.request.get('/api/v1/trips')).json()
  expect(trips).toHaveLength(3)
  expect(trips).toEqual(expect.arrayContaining(existing))
  expect(writes).toEqual(['POST', 'POST'])
})
test('gallery import focuses errors, skips bad files, validates dates and handles untouched edits', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page
    .locator('.start-choices input[type=file]')
    .setInputFiles(['server/test/sample.heic', 'package.json'])
  await expect(page.locator('.photo-import')).toContainText('package.json')
  const complete = button(page, 'Complete details')
  await complete.click()
  const search = page.getByLabel('Find a place')
  await expect(search).toBeFocused()
  await search.fill('Milan')
  await expect(page.locator('.place-results button')).toHaveCount(1)
  await expect(page.locator('.import-issues')).toContainText('Choose a search result')
  await search.press('Enter')
  await expect(button(page, 'Create journey')).toBeEnabled()
  await expect(button(page, 'Change place')).toBeVisible()
  await button(page, 'Change place').click()
  await expect(button(page, 'Create journey')).toBeEnabled()
  await search.fill('Como')
  await complete.click()
  await expect(search).toBeFocused()
  await button(page, 'Keep previous place').click()
  await page.locator('.import-title summary').click()
  const start = page.getByLabel('Start date')
  await start.fill('2099-01-01')
  await page.locator('.import-title summary').click()
  await complete.click()
  await expect(start).toBeFocused()
  await start.fill('2025-01-01')
  const end = page.getByLabel('End date')
  await end.fill('2024-01-01')
  await complete.click()
  await expect(end).toBeFocused()
  await end.fill('')
  await expect(button(page, 'Create journey')).toBeEnabled()
  expect(
    await page.locator('.photo-import').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
  expect(await (await page.request.get('/api/v1/trips')).json()).toEqual([])
})
test('gallery import in Polish navigates on a narrow phone and restores skipped photos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await page.addInitScript(() => {
    localStorage.setItem('globemory-language', 'pl')
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page.locator('.start-choices input[type=file]').setInputFiles('server/test/sample.heic')
  await button(page, 'Uzupełnij dane').click()
  await expect(page.locator('.place-picker input')).toBeFocused()
  await page.getByRole('button', { name: /Pomiń grupę/ }).click()
  await button(page, 'Uzupełnij dane').click()
  await expect(page.locator('.import-edit button').first()).toBeFocused()
  await page.locator('.import-edit button').first().click()
  await expect(page.locator('.import-issues')).toContainText('Wybierz miejsce')
  expect(
    await page.locator('.photo-import').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1)
})
test('gallery import rechecks storage before writing and keeps the selected photo', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page.locator('.start-choices input[type=file]').setInputFiles('server/test/sample.heic')
  await pick(page, 'Milan', 'Milan')
  await page.route(
    '**/v1/photos/check-duplicates',
    async (route) => {
      const res = await route.fetch()
      await route.fulfill({ json: { ...(await res.json()), storageLimit: 0 } })
    },
    { times: 1 },
  )
  await button(page, 'Create journey').click()
  await expect(page.locator('.import-issues')).toContainText('1 MiB more space')
  await button(page, 'Complete details').click()
  await expect(page.locator('.import-edit button').first()).toBeFocused()
  expect(await (await page.request.get('/api/v1/trips')).json()).toEqual([])
})
test('gallery import can skip unresolved photos and save the located ones', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page
    .locator('.start-choices input[type=file]')
    .setInputFiles(['server/test/sample.heic', 'public/photos/1.webp'])
  await pick(page, 'Milan', 'Milan')
  await page.locator('.import-strip button').first().click()
  await page.getByLabel('Move selected photo').selectOption('new')
  await page.getByRole('button', { name: /Skip photos without/ }).click()
  await button(page, 'Create journey').click()
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  const [trip] = await (await page.request.get('/api/v1/trips')).json()
  expect(trip.stops).toHaveLength(1)
  expect(trip.stops[0].place.name).toBe('Milan')
})
test('manual stop removal sends only the intentionally deleted ID', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await button(page, 'Add a journey').click()
  await pick(page, 'Milan', 'Milan')
  await button(page, 'Add another place').click()
  await pick(page, 'Bellagio', 'Bellagio')
  await button(page, 'Save journey').click()
  await button(page, 'Edit journey').click()
  const [before] = await (await page.request.get('/api/v1/trips')).json()
  await button(page, 'Remove Milan').click()
  const sent = page.waitForRequest(
    (r) => r.method() === 'PUT' && r.url().endsWith('/trips/' + before.id),
  )
  await button(page, 'Save journey').click()
  expect((await sent).postDataJSON().removedStopIds).toEqual([before.stops[0].id])
  await expect(page.locator('.journey-detail h1')).toHaveText('Bellagio')
  const [after] = await (await page.request.get('/api/v1/trips')).json()
  expect(after.stops).toEqual([before.stops[1]])
})
test('unavailable target requires explicit selection before creating a journey', async ({
  page,
}) => {
  const res = await page.request.post('/api/v1/trips', {
    headers: { origin },
    data: { title: 'Old', stops: [{ name: 'Home', countryCode: 'ITA', position: [9, 45] }] },
  })
  const old = await res.json()
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/atlas')
  await page.locator('.start-choices input[type=file]').setInputFiles('server/test/sample.heic')
  await pick(page, 'Milan', 'Milan')
  await page.locator('[data-target]').selectOption(old.id)
  const removed = await page.request.delete('/api/v1/trips/' + old.id, {
    headers: { origin, 'If-Match': JSON.stringify(old.version) },
  })
  expect(removed.status()).toBe(204)
  await button(page, 'Update journey').click()
  await button(page, 'Complete details').click()
  await expect(page.locator('[data-target]')).toBeFocused()
  expect(await (await page.request.get('/api/v1/trips')).json()).toEqual([])
  await page.locator('[data-target]').selectOption('')
  await expect(button(page, 'Create journey')).toBeEnabled()
  await expect(page.locator('.import-stop')).toHaveCount(1)
})

test('mobile atlas keeps map and journal independent when street tiles fail', async ({ page }) => {
  test.setTimeout(150000)
  page.setDefaultTimeout(30000)
  await page.setViewportSize({ width: 360, height: 800 })
  const errors: string[] = []
  const outside: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (req.url().startsWith('http') && !req.url().startsWith(origin)) outside.push(req.url())
  })
  await page.route('**/map/tiles/**', (route) =>
    route.fulfill({ status: 502, json: { code: 'MAP_UNAVAILABLE' } }),
  )
  await page.route('**/terrain/**', (route) => route.fulfill({ status: 502, json: {} }))
  const posted = await page.request.post('/api/v1/trips', {
    headers: { origin },
    data: {
      title: 'Gdańsk',
      startDate: '2025-01-01',
      endDate: '2025-01-01',
      stops: [{ name: 'Gdańsk', countryCode: 'POL', position: [18.65, 54.35] }],
    },
  })
  expect(posted.ok()).toBe(true)
  await page.goto('/atlas')
  const sheet = page.locator('.journal-sheet'),
    grip = page.locator('.journal-grip')
  await expect(sheet).toHaveAttribute('data-position', '1')
  const request = page.waitForRequest('**/map/tiles/**')
  await page.locator('.country-trip button').click()
  await request
  await expect(page.locator('.journey-detail > p')).toHaveText('1 Jan 2025')
  await expect(page.locator('.journey-number')).toBeVisible()
  await expect(page.locator('.start-fallback')).toHaveCount(0)
  const box = (await grip.boundingBox())!
  await page.mouse.move(150, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(150, 740, { steps: 5 })
  await page.mouse.up()
  await expect(sheet).toHaveAttribute('data-position', '0')
  await expect(page.locator('.journal-peek')).toContainText('Gdańsk')
  await button(page, 'Map layers').click()
  await button(page, 'Atlas').click()
  await expect(page.locator('.world[data-streets]')).toHaveCount(0)
  await button(page, 'Map layers').click()
  await button(page, 'Street map').click()
  await expect(page.locator('.world[data-streets]')).toHaveCount(1)
  await grip.press('ArrowUp')
  await page.locator('.stop-location').click()
  await expect(page.locator('.selected-stop')).toBeVisible()
  await grip.click()
  await expect(sheet).toHaveAttribute('data-position', '2')
  await expect(button(page, 'Edit journey')).toBeVisible()
  await grip.click()
  await page.locator('.journal-peek').click()
  for (const [width, height] of [
    [320, 600],
    [390, 844],
    [430, 932],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(sheet).toBeVisible()
    expect(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await page.locator('.country-back').click()
  await button(page, 'Want to visit').click()
  await expect(page.getByLabel('Find a destination')).toBeVisible()
  expect(outside).toEqual([])
  expect(errors).toEqual([])
})

for (const width of [1440, 390])
  test('Venezuela parks and a custom pin ' + width, async ({ page }) => {
    test.setTimeout(180000)
    page.setDefaultTimeout(30000)
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/atlas')
    await page
      .getByRole('button', { name: /Add a journey/ })
      .first()
      .click()
    await page.getByLabel('Journey name').fill('Venezuela')
    await pick(page, 'Caniama', 'Parque Nacional Canaima')
    await button(page, 'Add another place').click()
    await page.getByLabel('Find a place').fill('Parque del Este Caracas')
    await expect(page.locator('.place-results button')).toHaveCount(1)
    await capture(page, 'place-search')
    await page.locator('.place-results button').click()
    await button(page, 'Add another place').click()
    await page.getByLabel('Find a place').fill('My lookout')
    await expect(page.locator('.place-picker [role=status]')).toBeVisible()
    await button(page, 'Choose on the map').click()
    await expect(page.locator('.pin-controls')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByLabel('Find a place')).toHaveValue('My lookout')
    await button(page, 'Choose on the map').click()
    await capture(page, 'place-pin')
    await page.locator('.pin-controls .pill').click()
    await expect(page.getByLabel('Place name')).toHaveValue('My lookout')
    await page.locator('.place-picker select').selectOption('VEN')
    await page.getByLabel('Latitude').fill('10.5')
    await page.getByLabel('Longitude').fill('-66.85')
    await button(page, 'Choose on the map').click()
    await expect(page.locator('.pin-controls small')).toContainText('10.5, -66.85')
    await page.mouse.click(width / 2 + 40, 400)
    await expect(page.locator('.pin-controls small')).not.toHaveText('10.5, -66.85')
    await page.locator('.pin-controls .pill').click()
    await button(page, 'Add place').click()
    await button(page, 'Save journey').click()
    await expect(page.locator('.journey-detail strong')).toHaveCount(3)
    await page.reload()
    const [trip] = await (await page.request.get('/api/v1/trips')).json()
    expect(trip.title).toBe('Venezuela')
    expect(trip.stops.map((s: { placeId?: number }) => s.placeId)).toEqual([
      3647119,
      -21,
      undefined,
    ])
    expect(trip.stops[2].place.name).toBe('My lookout')
    expect(trip.stops[2].place.position[0]).toBeCloseTo(-66.85, 1)
    await page.locator('.country-trip button').first().click()
    if (width === 390) await page.locator('.journal-grip').click()
    await button(page, 'Edit journey').click()
    await button(page, 'Change My lookout').click()
    await button(page, 'Choose on the map').click()
    await expect(page.locator('.pin-controls small')).toContainText(
      String(trip.stops[2].place.position[0]),
    )
    await page.mouse.click(width / 2 - 60, 400)
    await expect(page.locator('.pin-controls small')).not.toContainText(
      String(trip.stops[2].place.position[0]),
    )
    await page.locator('.pin-controls .pill').click()
    await button(page, 'Use this place').click()
    await button(page, 'Save journey').click()
    await expect(page.locator('.journey-detail strong')).toHaveCount(3)
    const [edited] = await (await page.request.get('/api/v1/trips')).json()
    expect(edited.stops[2].id).toBe(trip.stops[2].id)
    expect(edited.stops[2].place.position).not.toEqual(trip.stops[2].place.position)
    expect(edited.stops.slice(0, 2)).toEqual(trip.stops.slice(0, 2))
  })

test('Atlas zooms out before hiding the street map and loads regional labels', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1100, height: 760 })
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('Failed to load resource'))
      errors.push(msg.text())
  })
  await page.route('**/map/tiles/**', (route) =>
    route.fulfill({ status: 200, body: Buffer.alloc(0) }),
  )
  await page.route('**/terrain/**', (route) => route.fulfill({ status: 502, json: {} }))
  const saved = await page.request.post('/api/v1/trips', {
    headers: { origin },
    data: {
      stops: [
        { name: 'Grudziądz', countryCode: 'POL', position: [18.75, 53.59] },
        { name: 'Walk', countryCode: 'POL', position: [18.77, 53.59] },
      ],
    },
  })
  expect(saved.ok()).toBe(true)
  let receivedLabels = false
  page.on('response', (res) => {
    if (res.url().endsWith('/geo/settlements-v1.pmtiles') && res.status() === 206)
      receivedLabels = true
  })
  await page.goto('/atlas')
  await page.locator('.country-trip button').click()
  const globe = page.locator('.world')
  await expect(globe).toHaveAttribute('data-streets', '')
  await page.locator('.stop-location').first().click()
  await expect(page.locator('.selected-stop')).toBeVisible()
  await button(page, 'Map layers').click()
  // The second badge moves towards the centered stop as the camera zooms out.
  const samples = await page
    .locator('.journey-number')
    .nth(1)
    .evaluateHandle((host) => {
      const values = new Set<string>()
      const observer = new MutationObserver(() => values.add((host as HTMLElement).style.transform))
      observer.observe(host, { attributes: true, attributeFilter: ['style'] })
      return { values, observer }
    })
  await button(page, 'Atlas').click()
  await expect(globe).not.toHaveAttribute('data-streets', '')
  const count = await samples.evaluate(({ values, observer }) => {
    observer.disconnect()
    return values.size
  })
  await expect.poll(() => receivedLabels).toBe(true)
  await page.waitForTimeout(1000)
  await page.screenshot({ path: testInfo.outputPath('grudziadz.png') })
  expect(errors).toEqual([])
  expect(count).toBeGreaterThan(1)
})
