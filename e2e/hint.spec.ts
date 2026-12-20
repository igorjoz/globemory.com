import { test, expect, type Page } from '@playwright/test'

// Measures the label against the cursor across the whole map, including all four edges.
async function sweep(page: Page) {
  const box = (await page.locator('.world canvas').boundingBox())!
  const found: { name: string; right: number; bottom: number; gap: number; inside: boolean }[] = []
  for (const down of [0.03, 0.25, 0.5, 0.75, 0.97])
    for (const across of [0.03, 0.2, 0.4, 0.6, 0.8, 0.9, 0.97]) {
      const x = Math.round(box.x + box.width * across)
      const y = Math.round(box.y + box.height * down)
      await page.mouse.move(x, y)
      const hint = await page.evaluate(
        () =>
          new Promise<{ name: string; l: number; t: number; w: number; h: number } | undefined>(
            (done) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const el = document.querySelector<HTMLElement>('.hint')
                  if (!el) return done(undefined)
                  const parent = el.offsetParent!.getBoundingClientRect()
                  // Layout offsets are unaffected by the entrance animation.
                  done({
                    name: el.textContent!,
                    l: parent.left + el.offsetLeft,
                    t: parent.top + el.offsetTop,
                    w: el.offsetWidth,
                    h: el.offsetHeight,
                  })
                }),
              ),
          ),
      )
      if (!hint) continue
      const { l, t, w, h } = hint
      const dx = Math.max(l - x, 0, x - (l + w))
      const dy = Math.max(t - y, 0, y - (t + h))
      found.push({
        name: hint.name.slice(0, 40),
        right: Math.round(box.x + box.width - x),
        bottom: Math.round(box.y + box.height - y),
        gap: Math.round(Math.hypot(dx, dy)),
        inside:
          l >= box.x &&
          t >= box.y &&
          l + w <= box.x + box.width + 1 &&
          t + h <= box.y + box.height + 1,
      })
    }
  return found
}

for (const path of ['/', '/signature-atlas'])
  test('map label stays beside the cursor on ' + path, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    const canvas = page.locator('.world canvas')
    await expect(canvas).toBeVisible()
    await expect(page.locator('.map-status')).toHaveCount(0)
    for (let i = 0; i < 2; i++)
      await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
    const box = (await canvas.boundingBox())!
    // The map centre is open sea, so wait for a label over North Africa instead.
    let attempt = 0
    await expect(async () => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.75 + (attempt++ % 2))
      await expect(page.locator('.hint')).toBeVisible({ timeout: 300 })
    }).toPass({ timeout: 20000 })
    const found = await sweep(page)
    expect(found.filter((f) => f.right < 280).length).toBeGreaterThan(3)
    expect(found.filter((f) => f.gap > 24 || !f.inside)).toEqual([])
  })
