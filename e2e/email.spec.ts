import { test, expect } from '@playwright/test'
import { emailTemplate } from '../server/emailTemplates'

for (const path of ['verify-email', 'reset-password'] as const) {
  test('email postcard / ' + path, async ({ page, baseURL }) => {
    const { html } = emailTemplate(baseURL!, path, 'preview')
    await page.setContent(html)
    for (const width of [720, 390, 320]) {
      await page.setViewportSize({ width, height: 700 })
      await page.emulateMedia({ colorScheme: width === 320 ? 'dark' : 'light' })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(width)
      expect(
        await page.evaluate(() => [...document.images].every((img) => img.naturalWidth > 0)),
      ).toBe(true)
      if (width !== 320) {
        // Wait for the resized page to paint before capturing a fresh Chromium surface.
        await page.evaluate(async () => {
          await Promise.all([...document.images].map((image) => image.decode()))
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          )
        })
        await page.screenshot({
          path: 'docs/screenshots/mail/' + path + '-' + width + '.png',
          fullPage: true,
        })
      }
    }
    await page.route('**/mail/*', (route) => route.abort())
    await page.setContent(
      html.replaceAll('.jpg', '.jpg?blocked').replaceAll('.png', '.png?blocked'),
    )
    await expect(page.getByRole('link').first()).toBeVisible()
    await expect(page.locator('a.cta')).toHaveAttribute('href', baseURL + '/' + path + '#preview')
    expect(await page.locator('a.cta').evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(52)
  })
}
