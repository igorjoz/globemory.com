import { expect, test, type Page } from '@playwright/test'

async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
}
const sizes = [
  [1440, 900],
  [390, 844],
  [320, 568],
  [740, 360],
]

for (const [locale, heading, discover, done] of [
  ['en-GB', 'This place isn’t on the map.', 'Discover the island', 'Discovered'],
  ['pl-PL', 'Tego miejsca nie ma na mapie.', 'Odkryj wyspę', 'Odkryto'],
])
  test.describe(locale, () => {
    test.use({ locale })
    test('unknown addresses stay put and the island opens from the keyboard', async ({ page }) => {
      await withoutWebGL(page)
      for (const path of ['/no-such-place', '/no/such/place']) {
        await page.goto(path + '?token=secret#fragment')
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
        expect(new URL(page.url()).pathname).toBe(path)
        await expect(page.locator('.lost-path')).toHaveText(path)
        await expect(page.locator('body')).not.toContainText('secret')
      }
      await expect(page.locator('.island-sketch')).toBeVisible()
      await expect(page.locator('.discovery-stamp')).toHaveCount(0)
      const button = page.getByRole('button', { name: discover })
      await button.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.discovery')).toContainText(done)
      await expect(button).toBeFocused()
    })
    test('compact screens keep every action visible', async ({ page }) => {
      await withoutWebGL(page)
      await page.goto('/no-such-place-' + 'x'.repeat(200))
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        for (const href of ['/', '/demo'])
          await expect(page.locator(`.start-actions a[href="${href}"]`)).toBeInViewport({
            ratio: 1,
          })
        await expect(page.getByRole('button', { name: discover })).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      }
    })
  })

test('the globe finds the island and returns home on the same canvas', async ({ page }) => {
  const issues: string[] = []
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') issues.push(msg.text())
  })
  await page.goto('/no-such-place')
  const ready = page.locator('[data-island="ready"]')
  await expect(ready).toHaveCount(1)
  const canvas = page.locator('.world canvas')
  await canvas.evaluate((el) => el.setAttribute('data-original', ''))
  // The middle of the zero is a lagoon. The shelf around it still belongs to the island.
  await canvas.click()
  await expect(page.locator('.discovery-stamp')).toBeVisible()
  await page.getByRole('link', { name: 'Back home' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible()
  await expect(page.locator('canvas[data-original]')).toHaveCount(1)
  await expect(page.locator('[data-island]')).toHaveCount(0)
  await expect(page.locator('.discovery')).toHaveCount(0)
  await page.goBack()
  // Leaving halfway through the drawing must also stop its animation.
  await expect(page.locator('[data-island="drawing"]')).toHaveCount(1)
  await page.getByRole('link', { name: 'Explore demo' }).click()
  await expect(page.locator('.demo-label')).toBeVisible()
  await page.goto('/modern-atlas')
  await expect(page).toHaveTitle(/Modern Atlas/)
  expect(issues).toEqual([])
})

test('screens / not found', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of sizes.slice(0, 2)) {
    await page.setViewportSize({ width, height })
    await page.goto('/no-such-place')
    await expect(page.locator('[data-island="ready"]')).toHaveCount(1)
    await page.getByRole('button', { name: 'Discover the island' }).click()
    await expect(page.locator('.discovery-stamp')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const target = 'docs/screenshots/not-found/' + width + 'x' + height
    for (const night of [false, true]) {
      if (night) await page.getByRole('button', { name: 'Dark mode' }).click()
      await page.waitForTimeout(1700)
      await page.screenshot({ path: target + (night ? '-night' : '') + '.jpg', quality: 90 })
    }
    await page.getByRole('button', { name: 'Light mode' }).click()
  }
})
