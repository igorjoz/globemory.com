import { test, expect, type Page } from '@playwright/test'
import { link } from '../server/test/mail'
const email = 'bob@example.test'
const password = 'private-atlas-2026'
const headers = { Origin: 'http://127.0.0.1:4173' }
async function login(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/atlas$/)
}
test('registration, two devices, recovery, and a private journal without WebGL', async ({
  page,
  browser,
}) => {
  await page.goto('/atlas')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(page.getByText('Closed testing')).toBeVisible()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Check your inbox')).toBeVisible()
  await page.goto(await link(email))
  await page.getByRole('button', { name: 'Confirm email' }).click()
  await expect(page.getByText('Email confirmed.', { exact: false })).toBeVisible()
  await login(page)
  await expect(page.getByText('Where have you been?')).toBeVisible()
  const saved = await page.request.post('/api/v1/trips', {
    headers,
    data: {
      title: 'Lake Como',
      startDate: '2025-06-07',
      stops: [
        { name: 'Como', countryCode: 'ITA', position: [9.08, 45.81] },
        { name: 'Bellagio', countryCode: 'ITA', position: [9.26, 45.98] },
      ],
    },
  })
  expect(saved.status()).toBe(201)
  await page.reload()
  await expect(page.getByText('Como → Bellagio')).toBeVisible()
  const mobile = await browser.newPage({
    baseURL: headers.Origin,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    await mobile.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null
    })
    await login(mobile)
    await expect(mobile.getByText('Como → Bellagio')).toBeVisible()
    await mobile.getByRole('button', { name: 'My account' }).click()
    await mobile.getByRole('button', { name: 'Sign out' }).click()
    await expect(mobile).toHaveURL(/\/login$/)
    await mobile.goBack()
    await expect(mobile.getByText('Como → Bellagio')).toHaveCount(0)
    await login(mobile)
    await expect(mobile.getByText('Lake Como', { exact: false })).toBeVisible()
    await mobile.goto('/forgot-password')
    await mobile.getByLabel('Email address').fill(email)
    await mobile.getByRole('button', { name: 'Send reset link' }).click()
    await expect(mobile.getByText(/If the account exists/)).toBeVisible()
    await mobile.goto(await link(email, true))
    await mobile.getByLabel('New password').fill('changed-private-password')
    await mobile.getByRole('button', { name: 'Save password' }).click()
    await expect(mobile.getByText(/Password saved/)).toBeVisible()
    await page.reload()
    await expect(page).toHaveURL(/\/login$/)
  } finally {
    await mobile.close()
  }
})
test('public demo is usable during API downtime', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/demo')
  await expect(page.locator('.summary')).toContainText('18 journeys')
  await page.goto('/atlas')
  await expect(page.getByText('Try again')).toBeVisible()
  await page.unroute('**/api/**')
  await page.getByText('Try again').click()
  await expect(page).toHaveURL(/\/login$/)
})

test('closed registration, email recovery and small screens', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Create my globe' }).click()
  await expect(page).toHaveTitle('Create your globe — Globemory')
  await page.getByLabel('Email address').fill('outside@example.test')
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('invited email addresses only')
  for (const route of [
    'login',
    'register',
    'verify-email',
    'reset-password#invalid',
    'forgot-password',
  ]) {
    await page.goto('/' + route)
    await expect(page.locator('form')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})
