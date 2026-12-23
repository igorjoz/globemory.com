import { test, expect, type Page } from '@playwright/test'

async function journal(page: Page) {
  const countries = [
    'ITA',
    'POL',
    'DEU',
    'FRA',
    'CZE',
    'BEL',
    'NLD',
    'AUT',
    'PRT',
    'DNK',
    'SWE',
    'FIN',
    'NOR',
    'GBR',
    'IRL',
    'ESP',
  ].map((code) => ({ code, name: code, continent: 'Europe' }))
  const data: Record<string, unknown> = {
    'get-session': { user: { id: 'fixture', email: 'atlas@example.test' } },
    config: { mobile: true, streets: false },
    countries,
    'country-marks': countries.map((country, i) => ({
      country,
      version: '1',
      years: i === 15 ? [] : [2025 - i],
    })),
    'country-plans': [{ code: 'JPN', version: '1', note: '', completedAt: null }],
  }
  await page.route('**/api/**', (route) =>
    route.fulfill({ json: data[route.request().url().split('/').pop()!] ?? [] }),
  )
  await page.goto('/atlas')
  await expect(page.locator('.country-panel')).toBeVisible()
}
test('journal fills the viewport, scrolls once and keeps focus and canvas through exploration', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await journal(page)
  const panel = page.locator('.start-copy')
  const canvas = page.locator('.world canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
  const original = await canvas.elementHandle()
  await page.locator('.map-key button').click()
  await expect(page.locator('.key-details')).toContainText('2025')
  await page.keyboard.press('Escape')
  await expect(page.locator('.map-key button')).toBeFocused()
  const scroll = await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight
    return el.scrollTop
  })
  expect(scroll).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720)
  await expect(page.locator('.country-list li').last()).toBeInViewport()
  const toggle = page.locator('.explore-toggle')
  await toggle.click()
  await expect(panel).toBeHidden()
  await expect.poll(() => canvas.evaluate((el) => el.clientHeight)).toBe(720)
  await page.locator('.map-key button').click()
  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  await expect(panel).toBeVisible()
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(scroll)
  expect(await canvas.evaluate((el, old) => el === old, original)).toBe(true)
  await page.locator('.atlas-modes button').nth(1).click()
  await page.locator('.map-key button').click()
  await expect(page.locator('.key-details')).not.toContainText('2025')
})
test('mobile exploration returns to the same sheet and preserves language and theme', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem('globemory-language', 'pl')
    localStorage.setItem('signature-lighting', 'Blue hour')
  })
  await journal(page)
  const sheet = page.locator('.journal-sheet')
  await expect(sheet).toHaveAttribute('data-position', '1')
  await page.getByRole('button', { name: 'Eksploruj mapę' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.locator('.start-zoom button').first()).toBeVisible()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.getByRole('button', { name: 'Wróć do atlasu' }).click()
  await expect(sheet).toHaveAttribute('data-position', '1')
  await expect(page.locator('main.night')).toBeVisible()
})
test('demo map opens a local preview and Escape dismisses it before leaving', async ({ page }) => {
  await page.goto('/demo')
  await page.locator('.explore-toggle').click()
  await page.locator('.annotation.print:visible').first().click()
  await expect(page.locator('.explore-card')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.explore-card')).toHaveCount(0)
  await expect(page.locator('.explore-toggle')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(page.locator('.atlas-sheet')).toBeVisible()
})
test('landing stops on a real gesture, replays once and clears the scene on leaving', async ({
  page,
}) => {
  await page.goto('/')
  const demo = page.locator('.landing-demo')
  await expect(demo).toBeVisible()
  await page.locator('.world canvas').dispatchEvent('pointerdown')
  const phase = await demo.getAttribute('data-phase')
  await page.waitForTimeout(1700)
  await expect(demo).toHaveAttribute('data-phase', phase!)
  await demo.locator('button').click()
  await expect(demo).toHaveAttribute('data-phase', '6', { timeout: 45000 })
  await expect(page.locator('.annotation.print:visible').first()).toBeVisible()
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click()
  await expect(page.locator('.annotation.print')).toHaveCount(0)
})
test('reduced motion goes straight to the final example and uses only demo thumbnails', async ({
  page,
}) => {
  const requests = new Set<string>()
  page.on('request', (req) => {
    if (req.url().includes('/photos/')) requests.add(req.url())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.landing-demo')).toHaveAttribute('data-phase', '6')
  await expect(page.locator('.annotation.print:visible').first()).toBeVisible()
  await expect(page.locator('.landing-demo button')).toHaveCount(0)
  expect(requests.size).toBeLessThanOrEqual(3)
  expect([...requests].every((url) => url.endsWith('-sm.webp'))).toBe(true)
})
test('a delayed map leaves home actions available and the fallback localized', async ({ page }) => {
  let resume!: () => void
  const delayed = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.addInitScript(() => {
    localStorage.setItem('globemory-language', 'pl')
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.route(/StartGlobe.*\.js$/, async (route) => {
    await delayed
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  try {
    await expect(page.getByRole('link', { name: 'Załóż konto' })).toBeInViewport()
    await expect(page.getByRole('link', { name: 'Zobacz demo' })).toBeInViewport()
  } finally {
    resume()
  }
  await expect(page.locator('.start-fallback img')).toHaveAttribute('src', '/sample-globe-pl.jpg')
  await expect
    .poll(() =>
      page.locator('.start-fallback img').evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
})

test('native full screen is optional and zoom survives both layout switches', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/demo')
  await expect(page.locator('.world canvas')).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
  const diameter = () => page.locator('.sphere').evaluate((el) => el.clientWidth)
  const original = await diameter()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect.poll(diameter).not.toBe(original)
  await page.waitForTimeout(600)
  const zoomed = await diameter()
  const toggle = page.locator('.explore-toggle')
  await toggle.click()
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.getByRole('button', { name: 'Browser full screen' }).click()
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe('MAIN')
    await page.getByRole('button', { name: 'Exit browser full screen' }).click()
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  }
  await toggle.click()
  await expect.poll(diameter).toBe(zoomed)
  await expect(page.locator('.world canvas')).toHaveCount(1)
})
