import { test, expect } from '@playwright/test'

test('opening survives delayed JavaScript and hands off to the session panel', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('signature-lighting', 'Automatic')
    localStorage.setItem('globemory-language', 'pl')
  })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  let start!: () => void
  const scripts = new Promise<void>((resolve) => {
    start = resolve
  })
  await page.route('**/*.js', async (route) => {
    await scripts
    await route.continue()
  })
  let release!: () => void
  const session = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/get-session*', async (route) => {
    await session
    await route.fulfill({ json: { user: null } })
  })
  await page.goto('/login', { waitUntil: 'commit' })
  const opening = page.locator('#opening')
  await expect(opening).toBeVisible()
  await expect(opening).toContainText('Otwieramy atlas')
  await expect(opening).toHaveClass(/dusk/)
  await expect(opening.locator('.atlas-needle')).toHaveCSS('animation-name', 'none')
  start()
  await expect(page.locator('.atlas-panel')).toContainText('Sprawdzamy sesję')
  await expect(opening).toBeHidden()
  release()
  await expect(page.locator('.atlas-panel')).toHaveCount(0)
})

test('compare, expand and replay loading simulations', async ({ page }) => {
  await page.goto('/design-lab')
  await page.getByRole('link', { name: 'Loading experiences' }).click()
  await page.getByLabel('Duration').selectOption('0')
  await expect(page.locator('.preview-grid .atlas-face')).toHaveCount(3)
  await page.getByRole('button', { name: 'Night' }).click()
  await page.getByLabel('Viewport').selectOption('phone')
  await expect(page.locator('.phone .dusk')).toHaveCount(3)
  await page.getByLabel('Expand Living Cartography').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.atlas-face')).toBeVisible()
  await dialog.getByLabel('Duration').selectOption('200')
  await expect(dialog.locator('.preview-layer')).toBeHidden()
  await dialog.getByLabel('Duration').selectOption('0')
  await dialog.getByRole('button', { name: 'Replay' }).click()
  await expect(dialog.locator('.preview-layer')).toBeVisible()
  await page.keyboard.press('Escape')
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('dialog')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('session retry restores the form without a second full opening', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  let fail = true
  await page.route('**/api/auth/get-session*', (route) =>
    route.fulfill(fail ? { status: 503, json: {} } : { json: { user: null } }),
  )
  await page.goto('/login')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('#opening')).toBeHidden()
  fail = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('input[type=email]')).toBeVisible()
  await expect(page.locator('#opening')).toBeHidden()
})
