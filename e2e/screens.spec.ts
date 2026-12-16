import { test, expect } from '@playwright/test'
import { themes } from '../src/domain/model'

for (const slug of ['design-lab', ...themes])
  test('screens / ' + slug, async ({ page }) => {
    const issues: string[] = []
    page.on('pageerror', (err) => issues.push(err.message))
    page.on('console', (message) => {
      if (message.type() === 'error') issues.push(message.text())
    })
    const lab = slug === 'design-lab'
    await page.setViewportSize({ width: 1440, height: 900 })
    const start = Date.now()
    await page.goto(lab ? '/' : '/' + slug)
    if (!lab) {
      await expect(page.locator('.world canvas')).toBeVisible()
      await expect(page.locator('.map-status')).toHaveCount(0)
      console.log(slug, 'ms to map load', Date.now() - start)
    }
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [768, 1024],
      [1920, 1080],
      ...(['modern-atlas', 'living-atlas', 'signature-atlas'].includes(slug)
        ? [
            [1280, 800],
            [360, 800],
          ]
        : []),
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(lab ? 600 : 2500)
      const target = 'docs/screenshots/' + slug + '/' + width + 'x' + height
      await page.screenshot({ path: target + '.jpg', quality: 90, fullPage: lab })
      if ((slug === 'living-atlas' || slug === 'signature-atlas') && width === 1440) {
        await page.getByLabel('Dark mode').click()
        await page.waitForTimeout(900)
        await page.screenshot({ path: target + '-night.jpg', quality: 90 })
        await page.getByLabel('Light mode').click()
      }
      const metrics = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        scroll: [
          ...document.querySelectorAll('.memory,.timeline nav,.atlas-sheet,.atlas-time nav'),
        ].map((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]),
        broken: [...document.images]
          .filter((el) => el.complete && !el.naturalWidth)
          .map((el) => el.src),
      }))
      console.log(slug, width, JSON.stringify(metrics))
      expect(metrics.overflow).toBeFalsy()
      expect(metrics.broken).toEqual([])
      expect(issues).toEqual([])
    }
  })
