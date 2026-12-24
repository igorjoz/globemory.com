import { test, expect } from '@playwright/test'
import { link } from '../server/test/mail'
test.use({ locale: 'pl-PL' })
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
})
test('automatic preferences, stored override, draft and prototype isolation', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl')
  await expect(page.getByRole('heading')).toContainText('Każda podróż')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.getByRole('link', { name: 'Załóż konto' })).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.start-light')).toBeInViewport({ ratio: 1 })
  }
  await page.getByRole('link', { name: 'Załóż konto' }).click()
  await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
  await page.getByRole('button', { name: 'Załóż konto' }).click()
  await expect(page.getByLabel('Adres e-mail')).toHaveJSProperty(
    'validationMessage',
    'Uzupełnij to pole.',
  )
  await page.getByLabel('Adres e-mail').fill('draft@example.test')
  await page.getByLabel('Język').selectOption('en')
  await expect(page.getByLabel('Email address')).toHaveValue('draft@example.test')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByLabel('Create password', { exact: true })).toHaveJSProperty(
    'validationMessage',
    'Please fill in this field.',
  )
  await page.reload()
  await expect(page.getByLabel('Language')).toHaveValue('en')
  await page.getByLabel('Language').selectOption('auto')
  await expect(page.getByLabel('Język')).toHaveValue('auto')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'languages', { value: ['fr', 'en', 'pl'] })
    dispatchEvent(new Event('languagechange'))
  })
  await expect(page.getByLabel('Language')).toHaveValue('auto')
  await page.getByLabel('Language').selectOption('pl')
  await page.goto('/design-lab')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.goto('/demo')
  await page.getByRole('button', { name: 'Ustawienia atlasu' }).click()
  await page.getByLabel('Język').selectOption('en')
  await expect(page.getByRole('dialog', { name: 'Atlas settings' })).toBeVisible()
  await page.getByLabel('Language').selectOption('pl')
  await page.setViewportSize({ width: 320, height: 680 })
  const lighting = page.locator('.atlas-preferences fieldset')
  await expect(lighting).toBeVisible()
  expect(await lighting.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Szukaj', exact: true }).click()
  await page.getByLabel('Przeszukaj dziennik').fill('wlochy')
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Włochy', exact: true }),
  ).toBeVisible()
})
test('Polish activation, sign-in, countries, journey and recovery mail', async ({ page }) => {
  const email = 'polish@example.test',
    password = 'polish-atlas-2026'
  await page.goto('/register')
  await page.getByLabel('Adres e-mail').fill(email)
  await page.getByLabel('Utwórz hasło', { exact: true }).fill(password)
  await page.getByRole('checkbox', { name: /Akceptuję/ }).check()
  await page.getByRole('button', { name: 'Załóż konto' }).click()
  await expect(page.getByRole('heading', { name: 'Sprawdź pocztę' })).toBeVisible()
  await page.goto(await link(email, false, true))
  await expect(page.locator('.account-success')).toContainText('potwierdzony')
  await page.getByLabel('Adres e-mail').fill(email)
  await page.getByLabel('Hasło', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Zaloguj się' }).click()
  await page.getByRole('button', { name: /Zaznacz kraje/ }).click()
  await page.getByLabel('Znajdź kraj').fill('wlochy')
  await expect(page.locator('.country-list')).toContainText('Włochy')
  await page.goto('/atlas')
  await page.getByRole('button', { name: /Dodaj podróż/ }).click()
  await page.getByLabel('Znajdź miejsce').fill('Mediolan')
  await page.locator('.place-results button').first().click()
  await page.getByLabel('Nazwa podróży').fill('My trip')
  await page.getByLabel('Data rozpoczęcia').fill('2025-06-07')
  await page.locator('input[type=file]').first().setInputFiles('public/photos/1.webp')
  await page.getByRole('button', { name: 'Zapisz podróż' }).click()
  await expect(page.getByRole('heading', { name: 'My trip' })).toBeVisible()
  await expect(page.locator('.stop-photos img')).toHaveCount(1)
  await page.getByRole('button', { name: 'Moje konto' }).click()
  await page.getByRole('button', { name: 'Wyloguj się' }).click()
  await page.getByRole('link', { name: 'Nie pamiętasz hasła?' }).click()
  await page.getByLabel('Adres e-mail').fill(email)
  await page.getByRole('button', { name: 'Wyślij link do zmiany hasła' }).click()
  await expect(page.locator('.account-success')).toContainText('Jeśli konto istnieje')
  await page.goto(await link(email, true, true))
  await expect(page.getByRole('heading', { name: 'Ustaw nowe hasło' })).toBeVisible()
})

test('language changes work without storage and leave the open demo in place', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Unavailable', 'SecurityError')
      },
    }),
  )
  await page.goto('/')
  await page.getByLabel('Język').selectOption('en')
  await page.getByRole('link', { name: 'Explore demo' }).click()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByLabel('Search journal').fill('Bohemian light')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Bohemian light/ })
    .click()
  await page.getByRole('button', { name: 'Atlas settings' }).click()
  await page.getByLabel('Language').selectOption('pl')
  await page.setViewportSize({ width: 320, height: 680 })
  const lighting = page.locator('.atlas-preferences fieldset')
  await expect(lighting).toBeVisible()
  expect(await lighting.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Czeskie światło' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Odtwórz podróż', exact: true })).toBeVisible()
})
