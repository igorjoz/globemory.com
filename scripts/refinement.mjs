import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const [group = 'after', origin = 'http://127.0.0.1:5279', only] = process.argv.slice(2)
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ locale: 'pl-PL', viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.error(e.message))
const countries = [
  'POL',
  'DEU',
  'FRA',
  'ITA',
  'ESP',
  'CZE',
  'BEL',
  'NLD',
  'AUT',
  'PRT',
  'DNK',
  'SWE',
  'FIN',
  'NOR',
  'GBR',
  'IRL',
].map((code) => ({ code, name: code, continent: 'Europe' }))
await page.route('**/api/**', (r) =>
  r.fulfill({
    json:
      {
        'get-session': { user: { id: 'test', email: 'atlas@example.test' } },
        config: { mobile: true, streets: false },
        countries,
        'country-marks': countries.map((country, i) => ({
          country,
          version: '1',
          years: i === 15 ? [] : [new Date().getFullYear() - i],
        })),
      }[r.request().url().split('/').pop()] ?? [],
  }),
)
const dir = 'docs/screenshots/refinement/' + group
if (group !== 'fallback' && group !== 'performance') await mkdir(dir, { recursive: true })
async function capture(name) {
  await page.waitForTimeout(700)
  await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 81, timeout: 60000 })
  console.log(
    name,
    await page.evaluate(() => [
      innerHeight,
      document.documentElement.scrollHeight,
      ...['.start-map', '.start-copy', '.country-panel', '.journal-body', '.country-list'].map(
        (s) => {
          const el = document.querySelector(s)
          return el ? [el.offsetWidth, el.clientHeight, el.scrollHeight].join('/') : ''
        },
      ),
    ]),
  )
}
async function load(path) {
  await page.goto(origin + path, { timeout: 60000 })
  await page.locator('.world canvas').waitFor({ timeout: 60000 })
  await page.locator('.map-status').first().waitFor({ state: 'hidden', timeout: 60000 })
}
try {
  if (group === 'performance') {
    // One fresh browser context per run. Heap figures exclude GPU and worker allocations.
    const client = await page.context().newCDPSession(page)
    await client.send('Performance.enable')
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(2000)
      const observer = new MutationObserver(() => {
        if (
          document.querySelector('.start-actions') &&
          !performance.getEntriesByName('actions').length
        ) {
          performance.mark('actions')
          observer.disconnect()
        }
      })
      observer.observe(document, { subtree: true, childList: true })
    })
    await load('/')
    if (await page.locator('.landing-demo').count()) {
      await page
        .locator('.landing-demo[data-phase="6"]')
        .waitFor({ state: 'attached', timeout: 45000 })
      await page
        .locator('.annotation.print img')
        .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
    } else await page.waitForTimeout(9000)
    const snapshot = await page.evaluate(() => {
      const resources = performance.getEntriesByType('resource')
      const photos = resources.filter((entry) =>
        new URL(entry.name).pathname.startsWith('/photos/'),
      )
      return {
        actionsMs: Math.round(performance.getEntriesByName('actions')[0].startTime),
        canvas: document.querySelectorAll('.world canvas').length,
        photos: photos.length,
        photoBytes: photos.reduce((sum, r) => sum + r.encodedBodySize, 0),
        phase: document.querySelector('.landing-demo')?.dataset.phase,
      }
    })
    const { metrics } = await client.send('Performance.getMetrics')
    console.log({
      ...snapshot,
      heapMiB: (metrics.find((m) => m.name === 'JSHeapUsedSize').value / 1048576).toFixed(1),
    })
  } else if (group === 'before' || group === 'after') {
    await load('/atlas')
    for (const size of only
      ? [only]
      : [
          '1440x900',
          '1366x768',
          '1280x720',
          '1024x768',
          '1920x1080',
          '2560x1440',
          '768x1024',
          '390x844',
          '320x568',
        ]) {
      const [width, height] = size.split('x').map(Number)
      await page.setViewportSize({ width, height })
      await capture(size)
    }
  } else if (group === 'public') {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const route of ['home', 'demo', 'atlas']) {
      await page.setViewportSize({ width: 1440, height: 900 })
      await load(route === 'home' ? '/' : '/' + route)
      if (route === 'home') await page.locator('.annotation.print img').first().waitFor()
      if (route === 'atlas') await page.locator('.map-key button').click()
      await capture(route)
      await page.setViewportSize({ width: 390, height: 844 })
      await capture(route + '-mobile')
      if (route === 'atlas') {
        await page.locator('.explore-toggle').click()
        await capture('explore-mobile')
        await page.keyboard.press('Escape')
        await page.locator('.start-light').click()
        await page.locator('.map-key button').click()
        await capture('legend-night')
      }
    }
  } else if (group === 'fallback') {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await load(only === 'pl' ? '/' : '/design-lab/refinement?landing=a&phase=6')
    await page.locator('.annotation.print img').first().waitFor()
    await page.waitForTimeout(1200)
    await page.locator('.sphere').screenshot({
      path: only === 'pl' ? 'public/sample-globe-pl.jpg' : 'public/sample-globe.jpg',
      quality: 90,
      timeout: 60000,
    })
    console.log(
      await page
        .locator('.annotation.print img')
        .evaluateAll((imgs) => imgs.map((img) => img.getAttribute('src'))),
    )
  } else if (group === 'landing') {
    for (const v of ['a', 'b', 'c']) {
      for (const phase of [0, 2, 4, 6]) {
        if (only && !only.includes(v)) continue
        await load('/design-lab/refinement?landing=' + v + '&phase=' + phase)
        await page.locator('[data-phase="' + phase + '"]').waitFor({ timeout: 10000 })
        await capture(v + phase)
      }
    }
  } else {
    await load('/atlas')
    for (const v of ['a', 'b', 'c']) {
      await page.locator('main').evaluate((el, v) => (el.dataset.layout = v), v)
      await page.locator('.map-key').evaluate((el) => (el.dataset.variant = 'c'))
      await capture('layout-' + v)
      await page.locator('main').evaluate((el) => (el.dataset.layout = 'c'))
      await page.locator('.map-key').evaluate((el, v) => (el.dataset.variant = v), v)
      await capture('legend-' + v)
    }
    await page.locator('.explore-toggle').click()
    await capture('immersion')
  }
} finally {
  await browser.close()
}
