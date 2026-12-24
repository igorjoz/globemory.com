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
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(
    page.getByRole('alert').getByRole('link', { name: 'Create an account' }),
  ).toHaveAttribute('href', '/register')
  await page.goto('/register')
  await expect(page.getByText('Closed testing')).toBeVisible()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Create password', { exact: true }).fill(password)
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Check your inbox')).toBeVisible()
  await expect(page.getByText(email)).toBeVisible()
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled()
  const url = await link(email)
  let calls = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/api/auth/verify-email')) calls++
  })
  await page.goto(url)
  await expect(page.getByText(/Your email is confirmed/)).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
  expect(calls).toBe(1)
  await page.goto(url)
  await expect(page.getByText(/Your email is confirmed/)).toBeVisible()
  expect((await page.request.get('/api/v1/trips')).status()).toBe(401)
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
    await mobile.getByLabel('New password', { exact: true }).fill('changed-private-password')
    await mobile.getByLabel('Repeat password', { exact: true }).fill('another-password')
    await mobile.getByRole('button', { name: 'Save password' }).click()
    await expect(mobile.getByRole('alert')).toContainText('don’t match')
    await mobile.getByLabel('Repeat password', { exact: true }).fill('changed-private-password')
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
  await page.getByRole('link', { name: 'Create account' }).click()
  await expect(page).toHaveTitle('Create your account — Globemory')
  await page.getByLabel('Email address').fill('outside@example.test')
  await page.getByLabel('Create password', { exact: true }).fill(password)
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('invited testers only')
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

test('activation retries a network failure and clears invalid links', async ({ page }) => {
  await page.route('**/api/auth/verify-email', (route) => route.abort(), { times: 1 })
  await page.goto('/verify-email#invalid')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('alert')).toContainText('invalid or has expired')
  await expect(page).toHaveURL(/\/verify-email$/)
  await expect(page.getByLabel('Email address')).toBeVisible()
})

test('inbox countdown, password visibility and correcting the recipient', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.clock.install()
  await page.route('**/api/auth/sign-up/email', (route) =>
    route.fulfill({ json: { status: true } }),
  )
  await page.route('**/api/auth/send-verification-email', (route) =>
    route.fulfill({ json: { status: true } }),
  )
  await page.goto('/register')
  await page.getByLabel('Email address').fill(email)
  const passwordField = page.getByLabel('Create password', { exact: true })
  await passwordField.fill(password)
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(passwordField).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(passwordField).toHaveAttribute('type', 'password')
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled()
  await page.clock.fastForward(61000)
  await page.getByRole('button', { name: 'Resend email' }).click()
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled()
  await page.getByRole('link', { name: 'Change email address' }).click()
  await expect(page.getByLabel('Email address')).toHaveValue(email)
  await expect(passwordField).toHaveValue('')
})

test('switching account screens keeps only the email, including during recovery', async ({
  page,
}) => {
  await page.goto('/')
  await page.locator('.start-sign-in a').click()
  const nav = page.getByRole('navigation', { name: 'Account access' })
  const address = page.getByLabel('Email address')
  const secret = page.locator('input[name=password]')
  await expect(nav.locator('[aria-current]')).toHaveText('Sign in')
  await address.fill(email)
  await secret.fill(password)
  await page.getByRole('button', { name: 'Show password' }).click()
  await nav.getByText('Create account').press('Enter')
  await expect(nav.locator('[aria-current]')).toHaveText('Create account')
  await expect(address).toHaveValue(email)
  await expect(secret).toHaveValue('')
  await expect(secret).toHaveAttribute('type', 'password')
  await expect(secret).toHaveAttribute('autocomplete', 'new-password')
  await secret.fill(password)
  await nav.getByText('Sign in').click()
  await expect(address).toHaveValue(email)
  await expect(secret).toHaveValue('')
  await expect(secret).toHaveAttribute('autocomplete', 'current-password')
  await page.getByText('Forgot password?').click()
  await expect(address).toHaveValue(email)
  await page.getByRole('link', { name: 'Sign in' }).click()
  await expect(address).toHaveValue(email)
  await page.goBack()
  await expect(page).toHaveURL(/\/forgot-password$/)
  await page.goForward()
  await expect(address).toHaveValue(email)
})

test('failed sign-in offers registration and duplicate sign-up offers recovery', async ({
  page,
}) => {
  const existing = 'alice@example.test'
  await page.goto('/demo')
  await page.getByRole('link', { name: /Sign in/ }).click()
  await page.getByLabel('Email address').fill(existing)
  await page.getByLabel('Password', { exact: true }).fill('not-the-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('alert').getByRole('link', { name: 'Create an account' }).click()
  await expect(page.getByLabel('Email address')).toHaveValue(existing)
  await page.getByLabel('Create password', { exact: true }).fill('not-the-password')
  await page.getByRole('checkbox', { name: /I accept the/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText(/If your email needs confirmation/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible()
  await page.getByRole('link', { name: 'Sign in' }).click()
  await expect(page.getByLabel('Email address')).toHaveValue(existing)
  await page.getByLabel('Password', { exact: true }).fill('screenshots-only')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/atlas$/)
})

test('deleting an account requires the password and signs out', async ({ page }) => {
  const address = 'deleted@example.test'
  const secret = 'delete-me-2026'
  const signUp = () =>
    page.request.post('/api/auth/sign-up/email', {
      headers,
      data: { email: address, password: secret, acceptTerms: true },
    })
  expect((await signUp()).status()).toBe(200)
  await page.goto(await link(address))
  await expect(page.getByText(/Your email is confirmed/)).toBeVisible()
  await page.getByLabel('Email address').fill(address)
  await page.getByLabel('Password', { exact: true }).fill(secret)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/atlas$/)
  await expect(page.getByText('Where have you been?')).toBeVisible()
  expect(
    (await page.request.put('/api/v1/country-marks/ITA', { headers, data: {} })).status(),
  ).toBe(200)
  await page.getByRole('button', { name: 'My account' }).click()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await expect(
    page.getByRole('heading', { name: 'Delete your account permanently?' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete account' }).click()
  const confirm = page.getByLabel('Password', { exact: true })
  await confirm.fill('wrong-password')
  await page.getByRole('button', { name: 'Delete account and photos' }).click()
  await expect(page.getByRole('alert')).toHaveText('Incorrect password. Please try again.')
  expect((await page.request.get('/api/v1/country-marks')).status()).toBe(200)
  await confirm.fill(secret)
  await page.getByRole('button', { name: 'Delete account and photos' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Your account and all its data have been deleted.')).toBeVisible()
  expect((await page.request.get('/api/v1/country-marks')).status()).toBe(401)
  await page.goto('/atlas')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Email address').fill(address)
  await page.getByLabel('Password', { exact: true }).fill(secret)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('Check your email and password.')
})

test('privacy policy is linked from the home page, registration and account menu in both languages', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Privacy policy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page).toHaveTitle('Privacy policy — Globemory')
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'globemory@igorjoz.com' }).first()).toHaveAttribute(
    'href',
    'mailto:globemory@igorjoz.com',
  )
  await expect(page.getByText('My account → Delete account')).toBeVisible()
  await page.getByRole('combobox').first().selectOption('pl')
  await expect(page.getByRole('heading', { level: 1, name: 'Polityka prywatności' })).toBeVisible()
  await expect(page.locator('main')).toHaveAttribute('lang', 'pl')
  await page.getByRole('combobox').first().selectOption('en')
  await page.goto('/register')
  await expect(page.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute(
    'href',
    '/privacy',
  )
  await page.goto('/login')
  await page.getByLabel('Email address').fill('alice@example.test')
  await page.getByLabel('Password', { exact: true }).fill('screenshots-only')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/atlas$/)
  await expect(page.getByText('Where have you been?')).toBeVisible()
  await page.getByRole('button', { name: 'My account' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Privacy policy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
})

test('open registration requires the terms and explains daily limits', async ({ page }) => {
  await page.route('**/api/auth/config', (route) =>
    route.fulfill({ json: { registration: 'open', turnstile: null } }),
  )
  let sent: Record<string, unknown> | undefined
  let reply = { status: 429, json: { code: 'SIGNUP_PAUSED' } }
  await page.route('**/api/auth/sign-up/email', (route) => {
    sent = route.request().postDataJSON()
    return route.fulfill(reply)
  })
  await page.goto('/register')
  await expect(page.getByText('Enter your email address and choose a password.')).toBeVisible()
  await expect(page.getByText('Closed testing')).toHaveCount(0)
  await page.getByLabel('Email address').fill('new@example.test')
  await page.getByLabel('Create password', { exact: true }).fill('a-long-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  expect(sent).toBeUndefined()
  await page.getByRole('checkbox', { name: /I accept the Terms of service/ }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Registration is paused for today. Please try again tomorrow.',
  )
  expect(sent).toEqual({
    email: 'new@example.test',
    password: 'a-long-password',
    acceptTerms: true,
  })
  reply = { status: 429, json: { code: 'SIGNUP_LIMIT' } }
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('Too many accounts were created')
  reply = { status: 507, json: { code: 'STORAGE_FULL' } }
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('the server is low on space')
  await expect(page.getByRole('link', { name: 'Terms of service' })).toHaveAttribute(
    'href',
    '/terms',
  )
  await page.goto('/terms')
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of service' })).toBeVisible()
  await expect(page.getByText('Testing invitations')).toHaveCount(0)
  await page.goto('/privacy')
  await expect(page.getByText('Testing invitations')).toHaveCount(0)
  await expect(page.getByText('An account whose address was never confirmed')).toBeVisible()
  await page.getByRole('combobox').first().selectOption('pl')
  await page.goto('/terms')
  await expect(page.getByRole('heading', { level: 1, name: 'Regulamin' })).toBeVisible()
})
