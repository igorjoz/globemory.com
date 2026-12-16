import { test, expect, type Page } from '@playwright/test'
test.use({ viewport: { width: 1440, height: 900 } })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({
    path: 'docs/screenshots' + new URL(page.url()).pathname + '/' + name + '.jpg',
    quality: 90,
  })
}
const issues: string[] = []
test.beforeEach(({ page }) => {
  issues.length = 0
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(message.text())
  })
})
test.afterEach(() => expect(issues).toEqual([]))

test('Modern Atlas restores country, trip and place, then slices the year by month', async ({
  page,
}) => {
  await page.goto('/modern-atlas')
  await expect(page.locator('.world canvas')).toBeVisible()
  await expect(page.locator('.map-status')).toHaveCount(0)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const heap = async () =>
    (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize')!
      .value
  const before = await heap()
  const sample = page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const times: number[] = []
        const draw = (time: number) => {
          times.push(time)
          if (time - times[0] < 4000) requestAnimationFrame(draw)
          else resolve(times)
        }
        requestAnimationFrame(draw)
      }),
  )
  await button(page, 'Positano, Italy').click()
  await expect(page.locator('.country-page')).toContainText(
    '3 journeys · 18 travel days · 9 photos',
  )
  const times = await sample
  await page.waitForTimeout(1400)
  console.log(
    'Modern map sample',
    times.length - 1,
    'frames over',
    Math.round(times.at(-1)! - times[0]),
    'ms. JS heap bytes',
    before,
    await heap(),
  )
  await capture(page, 'country')
  await button(page, 'Explore The Amalfi coast').click()
  await expect(page.locator('.annotation.sequence:visible')).toHaveCount(3)
  await page.waitForTimeout(2300)
  await capture(page, 'route')
  await button(page, 'Stop 3 · Amalfi').click()
  await expect(page.locator('.editorial p')).toContainText('lemon peel')
  await button(page, 'View photo of Amalfi').click()
  await expect(page.locator('.viewer footer')).toContainText('Sea air')
  await expect(page.getByRole('dialog', { name: 'Photo viewer' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.viewer')).toHaveCount(0)
  for (const level of ['trip', 'country', 'world']) await button(page, 'Back to ' + level).click()
  await expect(page.locator('.plate-meta')).toContainText('Positano')
  await button(page, '2024').click()
  await button(page, 'Aug 2024').click()
  await expect(page.locator('.summary')).toContainText('13 journeys')
  await button(page, 'Sep 2024').click()
  await expect(page.locator('.summary')).toContainText('14 journeys')
  await button(page, 'Collapse year').click()
  await button(page, '2D map').click()
  await expect(button(page, '3D globe')).toBeVisible()
})

test('Living Atlas unfolds from the print, returns to it and remembers blue hour', async ({
  page,
}) => {
  await page.goto('/living-atlas')
  await expect(page.locator('.map-status')).toHaveCount(0)
  await expect(page.locator('.annotation.print:visible').first()).toBeVisible()
  expect(await page.locator('.annotation.print:visible').count()).toBeLessThanOrEqual(6)
  const cover = page.locator('.print-cover')
  await cover.click()
  await expect(page.locator('.story-pages')).toBeVisible()
  await expect(page.locator('.story-paper')).toHaveCSS('height', '900px')
  await page.waitForTimeout(450)
  await capture(page, 'story')
  await button(page, 'Read the story').click()
  await expect(page.locator('.spread')).toHaveCount(3)
  await page.locator('.spread').nth(1).scrollIntoViewIfNeeded()
  await page.waitForTimeout(850)
  await capture(page, 'story-page')
  await page.locator('.story-photo').nth(1).click()
  await expect(page.locator('.viewer footer')).toContainText('2 / 3')
  await expect(page.getByRole('dialog', { name: 'Photo viewer' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.viewer')).toHaveCount(0)
  await expect(page.locator('.photo-story')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.photo-story')).toHaveCount(0)
  await expect(cover).toBeFocused()
  await button(page, 'Dark mode').click()
  await page.reload()
  await expect(button(page, 'Light mode')).toBeVisible()
  await expect(page.locator('h1')).toHaveText('Letters from Como')
  await cover.click()
  await page.locator('.route-print button').nth(1).click()
  await expect(page.locator('.photo-story')).toHaveCount(0)
  await expect(cover).toContainText('Bellagio')
})
test('Mobile story, collapsed timeline and panel without WebGL', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/living-atlas')
  await expect(page.locator('.map-status')).toContainText('Map unavailable')
  await button(page, 'Toggle timeline').click()
  await expect(page.locator('.atlas-time nav')).toBeHidden()
  const grip = button(page, 'Resize memory panel')
  for (const position of [2, 0, 1]) {
    await grip.click()
    await expect(page.locator('.atlas-sheet')).toHaveAttribute('data-position', String(position))
  }
  await page.locator('.print-cover').click()
  await expect(page.locator('.story-pages')).toBeVisible()
  await page.waitForTimeout(600)
  await capture(page, 'mobile-story')
  await page.keyboard.press('Escape')
  await expect(page.locator('.photo-story')).toHaveCount(0)
})
test('Replay interruption and finale restore the previous atlas selection', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/modern-atlas')
  await expect(page.locator('.map-status')).toHaveCount(0)
  await button(page, 'Replay journeys').click()
  await button(page, '2026').click()
  await expect(page.locator('.phase-memory')).toBeVisible()
  await button(page, 'Playback speed').click()
  await button(page, 'Playback speed').click()
  await page.waitForTimeout(1400)
  await capture(page, 'replay')
  await button(page, 'Play').click()
  await expect(page.locator('.replay-end')).toContainText('18 journeys · 16 countries')
  await button(page, 'Return to atlas').click()
  await expect(page.locator('h1')).toHaveText('The Amalfi coast')
})

test('Phone map prints separate as the user zooms into a group', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/living-atlas')
  const pin = page.locator('.annotation.print.chosen:visible')
  await expect(pin).toHaveAttribute('data-more', /^\+\d+$/)
  const count = async () => Number(await pin.getAttribute('data-more'))
  const initial = await count()
  await pin.click()
  await expect.poll(count).toBeLessThan(initial)
  const next = await count()
  expect(next).toBeGreaterThan(0)
  await pin.click()
  await expect.poll(count).toBeLessThan(next)
  expect(await page.locator('.annotation.print:visible').count()).toBeLessThanOrEqual(3)
  await button(page, 'Map controls').click()
  await button(page, 'World view').click()
  await expect.poll(count).toBe(initial)
  await button(page, 'Map controls').click()
  await expect(button(page, 'Zoom in')).toBeHidden()
})

test('Anniversary opens a matching memory while offline from map services', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 3, 11, 12))
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/living-atlas')
  const memory = page.locator('.anniversary')
  await expect(memory).toContainText('On this day, 1 year ago · Varenna')
  await button(page, 'Next trip').click()
  await expect(page.locator('h1')).toContainText('Arctic Circle')
  await memory.click()
  await expect(page.locator('h1')).toHaveText('Letters from Como')
  await page.locator('.trail button').click()
  await page.locator('dialog a[href="/modern-atlas"]').click()
  await button(page, 'Varenna, Italy').click()
  await expect(page.locator('.visit')).toHaveCount(3)
  await button(page, 'Explore Dolomites at dawn').click()
  await expect(page.locator('h1')).toHaveText('Dolomites at dawn')
  await button(page, 'Back to country').click()
  await button(page, 'Back to world').click()
  await expect(page.locator('h1')).toHaveText('Letters from Como')
})

test('All phone stories decode and fit the panel without WebGL', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/living-atlas')
  const story = page.locator('.photo-story')
  const titles = new Set<string>()
  for (let i = 0; i < 18; i++) {
    await page.locator('.print-cover').click()
    await expect(story.locator('.story-pages')).toBeVisible()
    const title = await story.locator('h1').innerText()
    titles.add(title)
    await expect(story.locator('.story-hero img,.story-photo img')).toHaveCount(4)
    await expect(story.locator('.route-print circle')).toHaveCount(3)
    await expect(story.locator('.pass,.postal')).toHaveCount(1)
    const overflow = await story.evaluate(async (node) => {
      await Promise.all([...node.querySelectorAll('img')].map((img) => img.decode()))
      return node.scrollWidth - node.clientWidth
    })
    expect(overflow, title).toBe(0)
    if (title === 'Letters from Como') {
      await story
        .locator('.route-print')
        .evaluate((node) => node.scrollIntoView({ block: 'center' }))
      await capture(page, 'mobile-route')
    }
    await page.keyboard.press('Escape')
    await expect(story).toHaveCount(0)
    await button(page, 'Next trip').click()
  }
  expect(titles.size).toBe(18)
})
