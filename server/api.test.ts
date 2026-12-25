import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { fresh, testConfig } from './test/setup.js'
import { link } from './test/mail.js'
import { connect } from './db.js'
import {
  account,
  marks as markRows,
  photos,
  plans,
  session,
  stops,
  trips as tripRows,
  user,
  verification,
} from './schema.js'
import { eq, inArray, sql } from 'drizzle-orm'

const config = testConfig()
const alice = 'a' + Date.now() + '@example.test',
  bob = 'b' + Date.now() + '@example.test'
config.testers = new Set([alice, bob])
const password = 'Only-for-local-tests'
const db = connect(config.url)
const app = await createApp(config)
const trip = {
  title: 'Como',
  startDate: '2025-06-07',
  stops: [
    { name: 'Como', countryCode: 'ITA', position: [9.08, 45.81] },
    { name: 'Bellagio', countryCode: 'ITA', position: [9.26, 45.98] },
  ],
}
const auth = '/api/auth/',
  trips = '/api/v1/trips',
  marks = '/api/v1/country-marks'
function request(
  cookie: string,
  url: string,
  method: 'POST' | 'PUT' | 'GET' | 'DELETE' = 'GET',
  payload?: object,
  origin = config.origin,
  version?: string,
) {
  return app.inject({
    method,
    url,
    payload,
    headers: { cookie, origin, ...(version && { 'if-match': JSON.stringify(version) }) },
  })
}
async function login(email: string, pass = password) {
  const reply = await request('', auth + 'sign-in/email', 'POST', { email, password: pass })
  expect(reply.statusCode, reply.body).toBe(200)
  const cookie = reply.cookies[0]
  expect(cookie.httpOnly).toBe(true)
  return cookie.name + '=' + cookie.value
}
async function register(email: string) {
  const res = await request('', auth + 'sign-up/email', 'POST', {
    email,
    password,
    acceptTerms: true,
  })
  expect(res.statusCode, res.body).toBe(200)
  expect(res.json()).toEqual({ status: true })
  expect((await request('', auth + 'sign-in/email', 'POST', { email, password })).statusCode).toBe(
    403,
  )
  const token = (await link(email)).split('#')[1]
  const verified = await request('', auth + 'verify-email', 'POST', { token })
  expect(verified.statusCode, verified.body).toBe(200)
  return login(email)
}
let a: string, b: string
beforeAll(async () => {
  await fresh()
  a = await register(alice)
  b = await register(bob)
}, 20000)
afterAll(async () => {
  await app.close()
  await db.$client.end()
})

describe('two private journals', () => {
  it('blocks anonymous writes, other origins and uninvited users', async () => {
    expect((await request('', trips)).statusCode).toBe(401)
    expect((await request('', trips, 'POST', trip)).statusCode).toBe(401)
    expect((await request(a, trips, 'POST', trip, 'https://other.invalid')).statusCode).toBe(403)
    const email = 'uninvited@example.test'
    for (const [path, extra] of [
      ['sign-up/email', { acceptTerms: true }],
      ['sign-in/email', {}],
    ] as const)
      expect(
        (await request('', auth + path, 'POST', { email, password, ...extra })).statusCode,
      ).toBe(403)
    expect((await request('', auth + 'request-password-reset', 'POST', { email })).json()).toEqual({
      status: true,
    })
    expect(await db.select().from(user).where(eq(user.email, email))).toEqual([])
    expect((await request(a, auth + 'change-email', 'POST', {})).statusCode).toBe(404)
    config.testers.delete(bob)
    try {
      expect((await request(b, trips)).statusCode).toBe(401)
    } finally {
      config.testers.add(bob)
    }
  })
  it('accepts a duplicate registration without changing the existing login', async () => {
    const duplicate = await request('', auth + 'sign-up/email', 'POST', {
      email: alice,
      password: 'another-registration-password',
      acceptTerms: true,
    })
    expect(duplicate.statusCode).toBe(200)
    expect(duplicate.json()).toEqual({ status: true })
    expect(duplicate.cookies).toHaveLength(0)
    await login(alice)
  })
  it('keeps marks independent, with an optional year', async () => {
    expect((await request(a, marks + '/ITA', 'PUT', {})).statusCode).toBe(200)
    expect((await request(a, marks)).json()[0]).not.toHaveProperty('year')
    expect((await request(b, marks)).json()).toEqual([])
    expect((await request(b, marks + '/ITA', 'DELETE')).statusCode).toBe(404)
    await request(b, marks + '/ITA', 'PUT', { year: 2023 })
    await request(a, marks + '/ITA', 'PUT', { year: 2020 })
    expect((await request(b, marks)).json()[0].year).toBe(2023)
    expect((await request(a, marks)).json()[0].year).toBe(2020)
    expect((await request(b, marks + '/ITA', 'DELETE')).statusCode).toBe(204)
    for (const [code, body] of [
      ['ITA', { userId: 'other' }],
      ['ITA', { year: 0 }],
      ['XXX', {}],
    ] as const)
      expect((await request(a, marks + '/' + code, 'PUT', body)).statusCode).toBe(400)
  })
  it('lists the private catalog and guards multi-year writes across sessions', async () => {
    const catalog = '/api/v1/countries'
    expect((await request('', catalog)).statusCode).toBe(401)
    const rows = (await request(a, catalog)).json()
    expect(rows).toHaveLength(239)
    const codes = rows.map((row: { code: string }) => row.code)
    expect(codes).toEqual(expect.arrayContaining(['FIN', 'FRO', 'GRL', 'HKG', 'MAC']))
    expect(codes).not.toContain('ALD')
    expect(rows).toContainEqual({ code: 'POL', name: 'Poland', continent: 'Europe' })
    const url = marks + '/POL'
    const change = (cookie: string, version: string, years?: number[]) =>
      app.inject({
        method: years ? 'PUT' : 'DELETE',
        url,
        headers: { cookie, origin: config.origin, 'if-match': '"' + version + '"' },
        payload: years ? { years } : undefined,
      })
    for (const years of [[2020, 2020], [0], [2020.1], [new Date().getUTCFullYear() + 1]]) {
      expect((await request(a, url, 'PUT', { years })).statusCode).toBe(400)
    }
    const created = await request(a, url, 'PUT', { years: [2024, 2019] })
    expect(created.json()).toMatchObject({ years: [2019, 2024], year: 2024 })
    const { version } = created.json()
    expect((await request(a, url, 'PUT', {})).statusCode).toBe(412)
    expect((await request(a, url, 'PUT', { years: [] })).statusCode).toBe(412)
    expect((await request(a, url, 'DELETE')).statusCode).toBe(412)
    expect((await change(b, version, [2020])).statusCode).toBe(412)
    expect((await change(b, version)).statusCode).toBe(412)
    expect((await request(b, marks)).json()).toEqual([])
    const edited = await change(a, version, [2022, 2024])
    expect(edited.json().years).toEqual([2022, 2024])
    expect((await change(a, version, [])).statusCode).toBe(412)
    expect((await change(a, version)).statusCode).toBe(412)
    const cleared = await change(a, edited.json().version, [])
    expect(cleared.json().years).toEqual([])
    expect(cleared.json()).not.toHaveProperty('year')
    expect((await change(a, cleared.json().version)).statusCode).toBe(204)
    expect((await change(a, cleared.json().version, [2023])).statusCode).toBe(412)
  })
  it('rejects invalid dates, positions, countries, nested IDs and owner overrides', async () => {
    for (const data of [
      { userId: 'other' },
      { startDate: '2025-02-29' },
      { startDate: '9999-12-31' },
      { endDate: '2020-01-01' },
      { stops: [] },
      ...[
        { position: [0, 91] },
        { countryCode: 'XXX' },
        { photoIds: [] },
        { id: crypto.randomUUID() },
      ].map((p) => ({ stops: [{ ...trip.stops[0], ...p }] })),
    ])
      expect((await request(a, trips, 'POST', { ...trip, ...data })).statusCode).toBe(400)
    expect((await request(a, trips)).json()).toEqual([])
  })
  it('saves favorites for the owner and preserves them across edits', async () => {
    const original = (await request(a, trips, 'POST', trip)).json()
    expect(original.favorite).toBe(false)
    const path = trips + '/' + original.id
    const favorite = (cookie: string) =>
      request(cookie, path + '/favorite', 'PUT', { favorite: true }, undefined, original.version)
    expect((await favorite(b)).statusCode).toBe(404)
    const saved = (await favorite(a)).json()
    expect(saved.favorite).toBe(true)
    expect((await favorite(a)).statusCode).toBe(412)
    const edited = await request(
      a,
      path,
      'PUT',
      { ...trip, stops: trip.stops.map((stop, i) => ({ ...stop, id: original.stops[i].id })) },
      undefined,
      saved.version,
    )
    expect(edited.json().favorite).toBe(true)
    expect((await request(await login(alice), path)).json().favorite).toBe(true)
    const cleared = await request(
      a,
      path + '/favorite',
      'PUT',
      { favorite: false },
      undefined,
      edited.json().version,
    )
    expect(cleared.json().favorite).toBe(false)
    expect((await request(a, trips)).json()).toContainEqual(cleared.json())
    await request(a, path, 'DELETE', undefined, undefined, cleared.json().version)
  })
  it('persists ordered stops and protects reads, changes, deletion and nested references', async () => {
    const saved = await request(a, trips, 'POST', trip)
    expect(saved.statusCode, saved.body).toBe(201)
    const entry = saved.json(),
      path = trips + '/' + entry.id
    expect(entry.stops[0].photoIds).toEqual([])
    expect((await request(await login(alice), trips)).json()).toEqual([entry])
    expect((await request(b, trips)).json()).toEqual([])
    for (const method of ['GET', 'PUT', 'DELETE'] as const)
      expect((await request(b, path, method, method === 'PUT' ? trip : undefined)).statusCode).toBe(
        404,
      )
    const other = (await request(b, trips, 'POST', trip)).json()
    const attempted = {
      ...trip,
      title: 'Changed',
      stops: [{ ...trip.stops[0], id: entry.stops[0].id }],
    }
    expect(
      (await request(b, trips + '/' + other.id, 'PUT', attempted, undefined, other.version))
        .statusCode,
    ).toBe(404)
    expect((await request(b, trips + '/' + other.id)).json()).toEqual(other)
    expect((await request(a, path)).json()).toEqual(entry)
    const [second] = await db.select().from(user).where(eq(user.email, bob))
    await expect(
      db.insert(photos).values({ userId: second.id, stopId: entry.stops[0].id, objectKey: 'test' }),
    ).rejects.toThrow()
    const swapped = trip.stops.map((s, i) => ({ ...s, id: entry.stops[i].id })).reverse()
    for (const removedStopIds of [undefined, [], [swapped[0].id], [swapped[1].id, swapped[1].id]]) {
      const denied = await request(
        a,
        path,
        'PUT',
        { ...trip, stops: [swapped[0]], removedStopIds },
        undefined,
        entry.version,
      )
      expect(denied.statusCode).toBe(409)
      expect(denied.json().code).toBe('STOP_REMOVAL_NOT_CONFIRMED')
      expect((await request(a, path)).json()).toEqual(entry)
    }
    const updated = await request(
      a,
      path,
      'PUT',
      { ...trip, stops: swapped },
      undefined,
      entry.version,
    )
    expect(updated.json().stops).toEqual([...entry.stops].reverse())
    expect((await request(a, path, 'DELETE', undefined, undefined, entry.version)).statusCode).toBe(
      412,
    )
    const shortened = await request(
      a,
      path,
      'PUT',
      { ...trip, stops: [swapped[0]], removedStopIds: [swapped[1].id] },
      undefined,
      updated.json().version,
    )
    expect(shortened.json().stops).toEqual([entry.stops[1]])
    expect(
      (await request(a, path, 'DELETE', undefined, undefined, shortened.json().version)).statusCode,
    ).toBe(204)
    expect((await request(a, marks)).json()).toHaveLength(1)
  })
  it('preserves a private OSM stop snapshot after a catalog refresh', async () => {
    const stop = {
      name: 'Parque Francisco de Miranda',
      countryCode: 'VEN',
      position: [-66.84, 10.49],
      placeId: -21,
    }
    const nearby = (
      await request(a, '/api/v1/places/reverse', 'POST', {
        points: [{ id: 'one', longitude: -66.84, latitude: 10.49 }],
      })
    ).json()
    expect(nearby[0].matches[0]).toMatchObject({ placeId: -21, kind: 'park' })
    expect(
      (await request(a, trips, 'POST', { stops: [{ ...stop, geonameId: 123 }] })).statusCode,
    ).toBe(400)
    const saved = (await request(a, trips, 'POST', { stops: [stop] })).json()
    const path = trips + '/' + saved.id
    expect((await request(b, path)).statusCode).toBe(404)
    try {
      await db.$client.query("UPDATE places SET name='New name',longitude=1 WHERE id=-21")
      expect((await request(a, trips, 'POST', { stops: [stop] })).statusCode).toBe(400)
      const updated = (
        await request(
          a,
          path,
          'PUT',
          { title: 'Venezuela', stops: [{ ...stop, id: saved.stops[0].id }] },
          undefined,
          saved.version,
        )
      ).json()
      expect(updated.stops).toEqual(saved.stops)
      await request(a, path, 'DELETE', undefined, undefined, updated.version)
    } finally {
      await db.$client.query('UPDATE places SET name=$1,longitude=$2 WHERE id=-21', [
        stop.name,
        stop.position[0],
      ])
    }
  })

  it('allows editing a pair of merged maximum-length legacy plan notes', async () => {
    const url = '/api/v1/country-plans/FIN'
    const note = 'a'.repeat(5000) + '\n\n' + 'b'.repeat(5000)
    const saved = (await request(a, url, 'PUT', { note })).json()
    expect(saved.note).toBe(note)
    const edited = note + '!'
    const updated = (
      await request(a, url, 'PUT', { note: edited }, undefined, saved.version)
    ).json()
    expect(updated.note).toBe(edited)
    const tooLong = { note: 'x'.repeat(12_001) }
    expect((await request(a, url, 'PUT', tooLong, undefined, updated.version)).statusCode).toBe(400)
    expect(
      (await request(a, url, 'DELETE', undefined, undefined, updated.version)).statusCode,
    ).toBe(204)
  })

  it('searches places, retries creates safely and completes plans atomically', async () => {
    const plans = '/api/v1/country-plans'
    const plan = plans + '/ITA'
    const places = '/api/v1/places?q='
    expect((await request('', places + 'Como')).statusCode).toBe(401)
    expect((await request('', plans)).statusCode).toBe(401)
    expect((await request(a, places + 'a')).statusCode).toBe(400)
    expect((await request(a, places + 'Como&country=AUS')).json()[0].countryCode).toBe('AUS')
    for (const q of ['Canaima', 'Caniama', 'Canaima Venezuela']) {
      expect((await request(a, places + encodeURIComponent(q))).json()[0]).toMatchObject({
        placeId: 3647119,
        kind: 'nationalPark',
      })
    }
    const [park] = (await request(a, places + 'Parque%20del%20Este%20Caracas')).json()
    expect(park).toMatchObject({ placeId: -21, city: 'Caracas' })
    expect(park.geonameId).toBeUndefined()
    const {
      region,
      kind: _kind,
      city: _city,
      alias: _alias,
      ...stop
    } = (await request(a, places + 'Mediolan')).json()[0]
    expect(region).toBe('Lombardy')
    expect(stop).toMatchObject({ name: 'Milan', countryCode: 'ITA', position: [9.18951, 45.46427] })
    const initial = (await request(a, plan, 'PUT', { note: 'See the lake' })).json()
    expect(initial.completedAt).toBeNull()
    expect((await request(b, plans)).json()).toEqual([])
    expect(
      (await request(b, plan, 'DELETE', undefined, undefined, initial.version)).statusCode,
    ).toBe(412)
    expect(
      (await request(b, plan, 'PUT', { note: 'x' }, undefined, initial.version)).statusCode,
    ).toBe(412)
    const key = crypto.randomUUID()
    const create = (title: string) =>
      app.inject({
        method: 'POST',
        url: trips,
        headers: { cookie: a, origin: config.origin, 'idempotency-key': key },
        payload: { ...trip, title, stops: [stop] },
      })
    expect(
      (await request(a, trips, 'POST', { ...trip, stops: [{ ...stop, countryCode: 'AUS' }] }))
        .statusCode,
    ).toBe(400)
    expect((await request(a, plans)).json()).toEqual([initial])
    const first = (await create('Trip')).json()
    expect(first.stops[0].geonameId).toBe(stop.geonameId)
    expect((await create('Trip')).json()).toEqual(first)
    expect((await create('Different')).statusCode).toBe(409)
    const [completed] = (await request(a, plans)).json()
    expect(completed.completedAt).toBeTruthy()
    expect(completed.note).toBe(initial.note)
    expect(
      (await request(a, plan, 'PUT', { note: 'Old' }, undefined, initial.version)).statusCode,
    ).toBe(412)
    await request(a, trips + '/' + first.id, 'DELETE', undefined, undefined, first.version)
    expect((await request(a, plans)).json()).toEqual([completed])
    const reopened = (
      await request(a, plan, 'PUT', { note: 'Return' }, undefined, completed.version)
    ).json()
    expect(reopened.completedAt).toBeNull()
    await request(a, marks + '/ITA', 'PUT', {})
    expect((await request(a, plans)).json()).toEqual([reopened])
    await request(a, marks + '/ITA', 'PUT', { year: 2025 })
    const [done] = (await request(a, plans)).json()
    expect(done.completedAt).toBeTruthy()
    expect((await request(a, plan, 'DELETE', undefined, undefined, done.version)).statusCode).toBe(
      204,
    )
  })
  it('keeps originals private, normalizes phone pictures, deduplicates retries and cleans up cascades', async () => {
    const entry = (await request(a, trips, 'POST', trip)).json()
    const path = trips + '/' + entry.id
    const base = '/api/v1/photos/'
    const upload = (data: Buffer, key = crypto.randomUUID(), cookie = a) =>
      app.inject({
        method: 'POST',
        url: '/api/v1/stops/' + entry.stops[0].id + '/photos',
        headers: {
          cookie,
          origin: config.origin,
          'idempotency-key': key,
          'content-type': 'multipart/form-data; boundary=example',
        },
        payload: Buffer.concat([
          Buffer.from(
            '--example\r\nContent-Disposition: form-data; name="file"; filename="image.jpg"\r\nContent-Type: image/jpeg\r\n\r\n',
          ),
          data,
          Buffer.from('\r\n--example--\r\n'),
        ]),
      })
    const key = crypto.randomUUID()
    const image = sharp({ create: { width: 640, height: 240, channels: 3, background: 'red' } })
    const jpeg = await image.clone().withMetadata({ orientation: 6 }).jpeg().toBuffer()
    expect((await upload(jpeg, key, b)).statusCode).toBe(404)
    const result = await upload(jpeg, key)
    expect(result.statusCode, result.body).toBe(202)
    const id = result.json().id
    expect((await upload(jpeg, key)).json().id).toBe(id)
    expect((await upload(jpeg)).json().id).toBe(id)
    expect((await upload(Buffer.concat([jpeg, Buffer.from('other')]), key)).statusCode).toBe(409)
    const ids = [id]
    for (const data of [
      await image.clone().png().toBuffer(),
      await image.clone().webp().toBuffer(),
      await readFile('server/test/sample.heic'),
    ]) {
      ids.push((await upload(data)).json().id)
    }
    expect((await upload(Buffer.from('not a jpeg'))).statusCode).toBe(415)
    expect((await upload(Buffer.alloc(25 * 1024 * 1024 + 1))).statusCode).toBe(413)
    const invalid = (await upload(jpeg.subarray(0, 20))).json().id
    await expect
      .poll(async () => (await request(a, base + invalid)).json().status, { timeout: 20000 })
      .toBe('failed')
    for (const photo of ids) {
      expect((await request(a, base + photo)).json().status).toBe('ready')
      for (const suffix of ['', '/display', '/thumbnail'])
        expect((await request(b, base + photo + suffix)).statusCode).toBe(404)
    }
    expect((await request('', base + id + '/display')).statusCode).toBe(401)
    {
      const data = await image.clone().resize(100).png().toBuffer()
      const parallel = await Promise.all([upload(data), upload(data)])
      expect(parallel[0].json().id).toBe(parallel[1].json().id)
      const tempId = parallel[0].json().id
      await expect
        .poll(async () => (await request(a, base + tempId)).json().status, { timeout: 10000 })
        .toBe('ready')
      const current = (await request(a, path)).json()
      expect(
        (await request(a, base + tempId, 'DELETE', undefined, undefined, current.version))
          .statusCode,
      ).toBe(204)
    }
    expect((await request(a, base + id + '/original')).statusCode).toBe(404)
    expect(await readFile(config.photoRoot + '/originals/' + id)).toEqual(jpeg)
    const check = '/api/v1/photos/check-duplicates'
    const digests = [createHash('sha256').update(jpeg).digest('hex')]
    const info = (await request(a, check, 'POST', { digests })).json()
    expect(info.duplicates).toContainEqual({
      digest: digests[0],
      tripId: entry.id,
      stopId: entry.stops[0].id,
    })
    expect(info.usage[0].bytes).toBeGreaterThan(0)
    expect(info.storageLimit).toBe(400 * 1024 * 1024)
    {
      const extra = await image.clone().resize(80).png().toBuffer()
      const reserve = config.minFreeDisk
      config.minFreeDisk = Number.MAX_SAFE_INTEGER
      try {
        const refused = await upload(extra)
        expect(refused.statusCode).toBe(507)
        expect(refused.json()).toEqual({ code: 'STORAGE_FULL' })
        expect((await request(a, trips)).statusCode).toBe(200)
      } finally {
        config.minFreeDisk = reserve
      }
      expect((await request(a, check, 'POST', { digests })).json().usage).toEqual(info.usage)
    }
    {
      const extra = await image.clone().resize(90).png().toBuffer()
      const used = info.usage.reduce((n: number, row: { bytes: number }) => n + row.bytes, 0)
      config.storageLimit = used + extra.length - 1
      try {
        expect((await upload(extra)).statusCode).toBe(413)
      } finally {
        config.storageLimit = info.storageLimit
      }
    }
    expect((await request(b, check, 'POST', { digests })).json().duplicates).toEqual([])
    const reverse = '/api/v1/places/reverse'
    const point = { id: 'a', latitude: 45.46427, longitude: 9.18951 }
    const nearby = (
      await request(a, reverse, 'POST', { points: [point, { id: 'b', latitude: 0, longitude: 0 }] })
    ).json()
    expect(nearby[0].matches[0]).toMatchObject({ name: 'Milan', km: 0, countryCode: 'ITA' })
    expect(nearby[1].matches).toEqual([])
    expect((await request(a, reverse, 'POST', { points: Array(101).fill(point) })).statusCode).toBe(
      400,
    )
    expect((await request('', reverse, 'POST', { points: [point] })).statusCode).toBe(401)
    const thumb = await request(a, base + id + '/thumbnail')
    expect(thumb.headers['cache-control']).toBe('private, no-store')
    const meta = await sharp(thumb.rawPayload).metadata()
    expect(meta.height).toBe(480)
    expect(meta.exif).toBeUndefined()
    const latest = async () => (await request(a, path)).json()
    expect((await latest()).stops[0].photoIds).toEqual(ids)
    expect((await request(b, base + id, 'DELETE')).statusCode).toBe(404)
    expect(
      (await request(a, path + '/cover', 'PUT', { photoId: ids[1] }, undefined, entry.version))
        .statusCode,
    ).toBe(412)
    expect(
      (
        await request(
          a,
          path + '/cover',
          'PUT',
          { photoId: ids[1] },
          undefined,
          (await latest()).version,
        )
      ).statusCode,
    ).toBe(204)
    expect((await latest()).coverPhotoId).toBe(ids[1])
    expect(
      (await request(a, base + ids[1], 'DELETE', undefined, undefined, (await latest()).version))
        .statusCode,
    ).toBe(204)
    expect((await latest()).coverPhotoId).toBe(id)
    expect(
      (await request(a, path, 'DELETE', undefined, undefined, (await latest()).version)).statusCode,
    ).toBe(204)
    expect((await request(a, base + id + '/display')).statusCode).toBe(404)
    await expect
      .poll(() => existsSync(config.photoRoot + '/originals/' + id), { timeout: 6000 })
      .toBe(false)
  }, 35000)
  it('reads the same trip after restarting the service and limits account requests over HTTPS', async () => {
    const origin = 'https://globemory.com'
    const secureApp = await createApp({ ...config, origin, secure: true, smtp: null })
    const headers = { origin }
    const signIn = () =>
      secureApp.inject({
        method: 'POST',
        url: auth + 'sign-in/email',
        headers,
        payload: { email: alice, password },
      })
    const reloaded = await createApp(config)
    try {
      const saved = await request(a, trips, 'POST', trip)
      expect((await reloaded.inject({ url: trips, headers: { cookie: a } })).json()).toEqual([
        saved.json(),
      ])
      const response = await signIn()
      expect(response.cookies[0]).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' })
      for (let i = 0; i < 12; i++)
        await secureApp.inject({
          method: 'POST',
          url: auth + 'sign-in/email',
          headers,
          payload: { email: 'other@example.test', password },
        })
      expect((await signIn()).statusCode).toBe(429)
    } finally {
      await secureApp.close()
      await reloaded.close()
    }
  })
  it('logs out one device, resets all sessions and consumes the reset link once', async () => {
    const c = await login(alice)
    expect((await request(c, auth + 'sign-out', 'POST', {})).statusCode).toBe(200)
    expect((await request(c, trips)).statusCode).toBe(401)
    expect((await request(a, trips)).statusCode).toBe(200)
    const d = await login(alice)
    await request('', auth + 'request-password-reset', 'POST', { email: alice })
    const token = (await link(alice, true)).split('#')[1]
    const change = () =>
      request('', auth + 'reset-password', 'POST', { token, newPassword: 'Another-test-password' })
    expect((await change()).statusCode).toBe(200)
    expect((await change()).statusCode).toBe(400)
    for (const cookie of [a, d]) expect((await request(cookie, trips)).statusCode).toBe(401)
    expect(
      (await request('', auth + 'sign-in/email', 'POST', { email: alice, password })).statusCode,
    ).toBe(401)
    await login(alice, 'Another-test-password')
    expect((await request(b, trips)).statusCode).toBe(200)
  })
  it('removes expired sessions with their IP addresses and expired tokens on startup', async () => {
    const [{ id }] = await db.select({ id: user.id }).from(user).where(eq(user.email, bob))
    const past = new Date(Date.now() - 60000)
    const stale = crypto.randomUUID()
    await db.insert(session).values({
      id: stale,
      userId: id,
      token: stale,
      expiresAt: past,
      ipAddress: '192.0.2.1',
      userAgent: 'Expired',
    })
    await db
      .insert(verification)
      .values({ id: stale, identifier: 'reset-password:' + stale, value: id, expiresAt: past })
    const restarted = await createApp(config)
    try {
      await restarted.ready()
      expect(await db.select().from(session).where(eq(session.id, stale))).toEqual([])
      expect(await db.select().from(verification).where(eq(verification.id, stale))).toEqual([])
      expect((await request(b, trips)).statusCode).toBe(200)
    } finally {
      await restarted.close()
    }
  })
  it('deletes an account with its journal and photo files after confirming the password', async () => {
    const carol = 'c' + Date.now() + '@example.test'
    config.testers.add(carol)
    const activation = async () => {
      expect(
        (
          await request('', auth + 'sign-up/email', 'POST', {
            email: carol,
            password,
            acceptTerms: true,
          })
        ).statusCode,
      ).toBe(200)
      return (await link(carol)).split('#')[1]
    }
    const verify = (token: string) => request('', auth + 'verify-email', 'POST', { token })
    const oldLink = await activation()
    expect((await verify(oldLink)).statusCode).toBe(200)
    const c = await login(carol)
    const other = await login(carol)
    expect((await request(c, marks + '/FRA', 'PUT', { year: 2024 })).statusCode).toBe(200)
    expect(
      (await request(c, '/api/v1/country-plans/JPN', 'PUT', { note: 'Kyoto' })).statusCode,
    ).toBe(200)
    const entry = (await request(c, trips, 'POST', trip)).json()
    const jpeg = await sharp({
      create: { width: 320, height: 200, channels: 3, background: 'blue' },
    })
      .jpeg()
      .toBuffer()
    const uploaded = await app.inject({
      method: 'POST',
      url: '/api/v1/stops/' + entry.stops[0].id + '/photos',
      headers: {
        cookie: c,
        origin: config.origin,
        'idempotency-key': crypto.randomUUID(),
        'content-type': 'multipart/form-data; boundary=example',
      },
      payload: Buffer.concat([
        Buffer.from(
          '--example\r\nContent-Disposition: form-data; name="file"; filename="a.jpg"\r\nContent-Type: image/jpeg\r\n\r\n',
        ),
        jpeg,
        Buffer.from('\r\n--example--\r\n'),
      ]),
    })
    expect(uploaded.statusCode, uploaded.body).toBe(202)
    const photo = uploaded.json().id
    const files = [
      'originals/' + photo,
      'display/' + photo + '.webp',
      'thumbnails/' + photo + '.webp',
    ]
    await expect
      .poll(async () => (await request(c, '/api/v1/photos/' + photo)).json().status, {
        timeout: 20000,
      })
      .toBe('ready')
    for (const file of files) expect(existsSync(config.photoRoot + '/' + file)).toBe(true)
    await request('', auth + 'request-password-reset', 'POST', { email: carol })
    const resetToken = (await link(carol, true)).split('#')[1]
    const [{ id }] = await db.select({ id: user.id }).from(user).where(eq(user.email, carol))
    const remove = (cookie: string, body: object) =>
      request(cookie, auth + 'delete-account', 'POST', body)
    expect((await remove('', { password })).statusCode).toBe(401)
    expect((await remove(c, { password: 'Not-the-password' })).json()).toEqual({
      code: 'INVALID_PASSWORD',
    })
    expect((await remove(c, {})).statusCode).toBe(400)
    expect((await remove(c, { password, userId: 'other' })).statusCode).toBe(400)
    expect((await request(c, trips)).statusCode).toBe(200)
    const before = (await request(b, trips)).json()
    const deleted = await remove(c, { password })
    expect(deleted.statusCode, deleted.body).toBe(200)
    expect(deleted.cookies.every((cookie) => cookie.value === '' && cookie.maxAge === 0)).toBe(true)
    for (const cookie of [c, other]) expect((await request(cookie, trips)).statusCode).toBe(401)
    expect((await request(c, '/api/v1/photos/' + photo + '/display')).statusCode).toBe(401)
    expect(await db.select().from(user).where(eq(user.id, id))).toEqual([])
    for (const table of [session, account, markRows, plans, tripRows, stops, photos])
      expect(await db.select().from(table).where(eq(table.userId, id))).toEqual([])
    expect(await db.select().from(verification).where(eq(verification.value, id))).toEqual([])
    expect(
      (
        await request('', auth + 'reset-password', 'POST', {
          token: resetToken,
          newPassword: 'Restored-password',
        })
      ).statusCode,
    ).toBe(400)
    await expect
      .poll(() => files.some((file) => existsSync(config.photoRoot + '/' + file)), {
        timeout: 6000,
      })
      .toBe(false)
    expect((await request(b, trips)).json()).toEqual(before)
    expect((await remove(c, { password })).statusCode).toBe(401)
    expect(
      (await request('', auth + 'sign-in/email', 'POST', { email: carol, password })).statusCode,
    ).toBe(401)
    // The address is free again. A link from the deleted account must not
    // verify the new registration, which starts with an empty atlas.
    const newLink = await activation()
    expect((await verify(oldLink)).json()).toEqual({ code: 'INVALID_TOKEN' })
    expect((await db.select().from(user).where(eq(user.email, carol)))[0].emailVerified).toBe(false)
    expect((await verify(newLink)).statusCode).toBe(200)
    expect((await verify(oldLink)).statusCode).toBe(401)
    const again = await login(carol)
    expect((await request(again, trips)).json()).toEqual([])
    expect((await request(again, marks)).json()).toEqual([])
  }, 40000)
})

describe('open registration', () => {
  const stamp = Date.now()
  const open = (limits: Partial<typeof config.limits> = {}) =>
    createApp({
      ...config,
      open: true,
      testers: new Set(),
      turnstile: {
        site: 'test-site',
        secret: 'test-secret',
        verify: async (token: string) => token === 'human',
      },
      limits: { ...config.limits, ...limits },
    })
  const signUp = (target: Awaited<ReturnType<typeof createApp>>, email: string, body = {}) =>
    target.inject({
      method: 'POST',
      url: auth + 'sign-up/email',
      headers: { origin: config.origin },
      payload: { email, password, acceptTerms: true, turnstile: 'human', ...body },
    })
  it('accepts any address after Turnstile and the terms, and lets it sign in', async () => {
    const target = await open()
    try {
      expect((await target.inject({ url: auth + 'config' })).json()).toEqual({
        registration: 'open',
        turnstile: 'test-site',
      })
      const email = 'open' + stamp + '@example.test'
      expect((await signUp(target, email, { turnstile: undefined })).json()).toEqual({
        code: 'CAPTCHA_FAILED',
      })
      expect((await signUp(target, email, { turnstile: 'bot' })).statusCode).toBe(400)
      expect((await signUp(target, email, { acceptTerms: false })).statusCode).toBe(400)
      expect(await db.select().from(user).where(eq(user.email, email))).toEqual([])
      expect((await signUp(target, email)).statusCode).toBe(200)
      const token = (await link(email)).split('#')[1]
      const verified = await target.inject({
        method: 'POST',
        url: auth + 'verify-email',
        headers: { origin: config.origin },
        payload: { token },
      })
      expect(verified.statusCode).toBe(200)
      const signedIn = await target.inject({
        method: 'POST',
        url: auth + 'sign-in/email',
        headers: { origin: config.origin },
        payload: { email, password },
      })
      expect(signedIn.statusCode).toBe(200)
      const cookie = signedIn.cookies[0].name + '=' + signedIn.cookies[0].value
      expect((await target.inject({ url: trips, headers: { cookie } })).statusCode).toBe(200)
      // The invite-only service still refuses the same account.
      expect((await request(cookie, trips)).statusCode).toBe(401)
    } finally {
      await target.close()
    }
  })
  it('refuses new accounts when the disk is nearly full, but keeps sign-in working', async () => {
    const existing = 'space' + stamp + '@example.test'
    const before = await open()
    try {
      expect((await signUp(before, existing)).statusCode).toBe(200)
      const token = (await link(existing)).split('#')[1]
      const verified = await before.inject({
        method: 'POST',
        url: auth + 'verify-email',
        headers: { origin: config.origin },
        payload: { token },
      })
      expect(verified.statusCode).toBe(200)
    } finally {
      await before.close()
    }
    const target = await createApp({
      ...config,
      open: true,
      minFreeDisk: Number.MAX_SAFE_INTEGER,
    })
    try {
      const email = 'full' + stamp + '@example.test'
      const refused = await signUp(target, email, { turnstile: undefined })
      expect(refused.statusCode).toBe(507)
      expect(refused.json()).toEqual({ code: 'STORAGE_FULL' })
      expect(await db.select().from(user).where(eq(user.email, email))).toEqual([])
      const signedIn = await target.inject({
        method: 'POST',
        url: auth + 'sign-in/email',
        headers: { origin: config.origin },
        payload: { email: existing, password },
      })
      expect(signedIn.statusCode).toBe(200)
    } finally {
      await target.close()
    }
  })
  it('limits sign-ups per address, per day and by the mail quota', async () => {
    let target = await open({ signupsPerAddress: 2 })
    try {
      for (const n of [1, 2])
        expect((await signUp(target, `ip${n}-${stamp}@example.test`)).statusCode).toBe(200)
      expect((await signUp(target, 'ip3-' + stamp + '@example.test')).json()).toEqual({
        code: 'SIGNUP_LIMIT',
      })
    } finally {
      await target.close()
    }
    const [{ recent }] = await db
      .select({ recent: sql<number>`count(*)::int` })
      .from(user)
      .where(sql`${user.createdAt} > now() - interval '1 day'`)
    target = await open({ signupsPerDay: recent + 1 })
    try {
      expect((await signUp(target, 'day1-' + stamp + '@example.test')).statusCode).toBe(200)
      expect((await signUp(target, 'day2-' + stamp + '@example.test')).json()).toEqual({
        code: 'SIGNUP_PAUSED',
      })
    } finally {
      await target.close()
    }
    target = await open({ mailPerDay: 1 })
    try {
      expect((await signUp(target, 'mail1-' + stamp + '@example.test')).statusCode).toBe(200)
      await link('mail1-' + stamp + '@example.test')
      expect((await signUp(target, 'mail2-' + stamp + '@example.test')).json()).toEqual({
        code: 'SIGNUP_PAUSED',
      })
    } finally {
      await target.close()
    }
  })
  it('tells the owner once about each new account and keeps mail for account links', async () => {
    const mailpit = 'http://127.0.0.1:18025/api/v1/'
    const owner = 'owner' + stamp + '@example.test'
    const notices = async () =>
      (
        (await (
          await fetch(mailpit + 'search?query=' + encodeURIComponent('to:' + owner))
        ).json()) as { messages: { ID: string; Subject: string }[] }
      ).messages
    config.notify = owner
    let target = await open({})
    try {
      const email = 'notice1-' + stamp + '@example.test'
      expect((await signUp(target, email)).statusCode).toBe(200)
      await expect.poll(async () => (await notices()).length, { timeout: 5000 }).toBe(1)
      const [{ ID, Subject }] = await notices()
      expect(Subject).toBe('Nowe konto w Globemory')
      const { Text } = (await (await fetch(mailpit + 'message/' + ID)).json()) as { Text: string }
      expect(Text).toMatch(/Liczba wszystkich kont: \d+/)
      expect(Text).not.toContain(email)
      // Registering a taken address creates no account and sends no notice.
      await signUp(target, email)
      await target.close()
      // Half of three messages leaves room for one notice, then only for links.
      target = await open({ mailPerDay: 3 })
      for (const n of [2, 3]) {
        const next = 'notice' + n + '-' + stamp + '@example.test'
        expect((await signUp(target, next)).statusCode).toBe(200)
        await link(next)
        await expect.poll(async () => (await notices()).length, { timeout: 5000 }).toBe(2)
      }
      await new Promise((resolve) => setTimeout(resolve, 500))
      expect(await notices()).toHaveLength(2)
    } finally {
      config.notify = null
      await target.close()
    }
  })
  it('deletes accounts that were never confirmed after the grace period', async () => {
    const old = new Date(Date.now() - 8 * 24 * 3600_000)
    const ids = [crypto.randomUUID(), crypto.randomUUID()]
    await db.insert(user).values([
      { id: ids[0], name: 'Traveler', email: 'stale' + stamp + '@example.test', createdAt: old },
      {
        id: ids[1],
        name: 'Traveler',
        email: 'kept' + stamp + '@example.test',
        createdAt: old,
        emailVerified: true,
      },
    ])
    const target = await createApp(config)
    try {
      await target.ready()
      const left = await db.select({ id: user.id }).from(user).where(inArray(user.id, ids))
      expect(left).toEqual([{ id: ids[1] }])
    } finally {
      await target.close()
      await db.delete(user).where(eq(user.id, ids[1]))
    }
  })
})
