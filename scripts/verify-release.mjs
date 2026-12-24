import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { relative, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const host = 'globemory.com'
const routes = [
  'atlas',
  'register',
  'login',
  'verify-email',
  'forgot-password',
  'reset-password',
  'privacy',
  'terms',
  'demo',
  'design-lab',
  'design-lab/loading',
  'design-lab/refinement',
  'modern-atlas',
  'cinematic-earth',
  'expedition-journal',
  'living-atlas',
  'signature-atlas',
]
const get = (path, scheme = 'https') =>
  fetch(scheme + '://' + host + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) })
const index = await readFile(join(root, 'index.html'))
for (const path of [
  '/',
  '/index.html',
  ...routes.flatMap((route) => ['/' + route, '/' + route + '/']),
]) {
  const response = await get(path)
  assert.equal(response.status, 200, path)
  assert.match(response.headers.get('cache-control') ?? '', /no-cache/, path)
  assert.ok(index.equals(Buffer.from(await response.arrayBuffer())), path)
}

const redirect = await get('/signature-atlas', 'http')
assert.equal(redirect.status, 308)
assert.equal(redirect.headers.get('location'), 'https://' + host + '/signature-atlas')
const www = await fetch('https://www.' + host + '/demo?source=www', {
  redirect: 'manual',
  signal: AbortSignal.timeout(20000),
})
assert.equal(www.status, 301)
assert.equal(www.headers.get('location'), 'https://' + host + '/demo?source=www')
for (const path of ['/no-such-place', '/no/such/place']) {
  const response = await get(path)
  assert.equal(response.status, 404, path)
  assert.match(response.headers.get('cache-control') ?? '', /no-cache/, path)
  assert.equal(response.headers.get('x-frame-options'), 'DENY', path)
  assert.ok(index.equals(Buffer.from(await response.arrayBuffer())), path)
}
const missing = await get('/assets/nonexistent.js')
assert.equal(missing.status, 404)
assert.equal((await missing.text()).includes('<html'), false)

const health = await get('/api/health')
assert.equal(health.status, 200)
assert.equal((await health.json()).status, 'ok')
assert.equal((await get('/api/auth/get-session')).status, 200)
for (const resource of [
  'trips',
  'country-marks',
  'countries',
  'country-plans',
  'places?q=Como',
  ...['', '/thumbnail', '/display'].map(
    (suffix) => 'photos/00000000-0000-4000-8000-000000000000' + suffix,
  ),
]) {
  const response = await get('/api/v1/' + resource)
  assert.equal(response.status, 401)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
}
for (const resource of ['photos/check-duplicates', 'places/reverse']) {
  const response = await fetch('https://' + host + '/api/v1/' + resource, {
    method: 'POST',
    headers: { Origin: 'https://' + host, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(20000),
  })
  assert.equal(response.status, 401, resource)
  assert.match(response.headers.get('cache-control') ?? '', /no-store/)
}

assert.equal((await get('/api/unknown')).status, 404)

const entries = await readdir(root, { recursive: true, withFileTypes: true })
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const local = join(entry.parentPath, entry.name)
    return { local, path: '/' + relative(root, local) }
  })
files.push({
  local: fileURLToPath(new URL('../ASSET_CREDITS.md', import.meta.url)),
  path: '/ASSET_CREDITS.md',
})
const config = await get('/api/v1/map/config')
assert.equal(config.status, 200)
const flags = await config.json()
assert.equal(typeof flags.mobile, 'boolean')
assert.equal(typeof flags.streets, 'boolean')
if (flags.streets) assert.equal((await get('/api/v1/map/tiles/15/0/0.pbf')).status, 400)
const count = files.length
async function verifyFiles() {
  while (files.length) {
    const { path, local } = files.pop()
    const [expected, response] = await Promise.all([readFile(local), get(path)])
    assert.equal(response.status, 200, path)
    if (path.startsWith('/assets/'))
      assert.match(response.headers.get('cache-control') ?? '', /immutable/, path)
    assert.ok(expected.equals(Buffer.from(await response.arrayBuffer())), path)
  }
}
await Promise.all(Array.from({ length: 4 }, verifyFiles))
console.log(
  'Verified ' +
    count +
    ' files, home, ' +
    routes.length +
    ' application routes, HTTP redirect and missing asset handling.',
)
