import { expect, test } from '@playwright/test'

test('author credit links to the portfolio on the home page and in the guide', async ({ page }) => {
  const name = 'Crafted by Igor Józefowicz'
  await page.goto('/')
  const credit = page.getByRole('link', { name })
  await expect(credit).toHaveAttribute('href', 'https://igorjoz.com/')
  await expect(credit).toHaveAttribute('target', '_blank')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [740, 360],
    [360, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('link', { name: 'Create account' })).toBeInViewport({ ratio: 1 })
    await expect(credit).toBeInViewport({ ratio: 1, timeout: 3000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }

  await page.getByRole('button', { name: 'Dark mode' }).click()
  await page.getByRole('link', { name: 'Explore demo' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.start-sign-in a')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(credit).toBeFocused()
  await page.getByRole('button', { name: 'How it works' }).click()
  const guide = page.getByRole('dialog', { name: 'How it works' })
  await expect(guide.getByRole('link', { name })).toHaveAttribute('href', 'https://igorjoz.com/')
  await page.keyboard.press('Escape')
  await page.locator('.start-header').getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(credit).toHaveCount(0)
})
