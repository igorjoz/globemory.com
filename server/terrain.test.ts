import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import sharp from 'sharp'
import { afterEach, expect, it, vi } from 'vitest'
import { terrainRoutes } from './terrain.js'

const png = await sharp({ create: { width: 256, height: 256, channels: 3, background: '#800000' } })
  .png()
  .toBuffer()
const response = () =>
  new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
const download = vi.fn<typeof fetch>()
const prefix = '/api/v1/terrain/'
const cleanup: (() => Promise<unknown>)[] = []
async function setup(capacity = png.length * 2) {
  const directory = await mkdtemp(join(tmpdir(), 'globe-'))
  cleanup.push(() => rm(directory, { recursive: true, force: true }))
  const app = Fastify()
  cleanup.push(() => app.close())
  terrainRoutes(app, { directory, download, capacity })
  return (path: string) => app.inject({ url: prefix + path, headers: { cookie: 'private=test' } })
}
afterEach(async () => {
  for (const fn of cleanup.splice(0).reverse()) await fn()
  download.mockReset()
})
it('rejects invalid coordinates before contacting the elevation provider', async () => {
  const get = await setup()
  for (const path of ['12/1/1.png', '4/16/0.png', '6/0/64.png', '5/-1/0.png', '5/1/01.png']) {
    expect((await get(path)).statusCode).toBe(400)
  }
  expect(download).not.toHaveBeenCalled()
})
it('coalesces requests, isolates credentials, and evicts the least recently read tile', async () => {
  const get = await setup()
  download.mockImplementation(async () => response())
  const a = '11/2047/0.png',
    b = '6/1/1.png'
  const results = await Promise.all([get(a), get(a)])
  expect(results[0].rawPayload).toEqual(png)
  expect(results[1].headers['cache-control']).toBe('public, max-age=2592000')
  expect(download).toHaveBeenCalledTimes(1)
  expect(download.mock.calls[0][0]).toBe(
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + a,
  )
  expect(download.mock.calls[0][1]?.headers).toBeUndefined()
  await get(b)
  await get(a)
  await get('7/1/1.png')
  await get(a)
  expect(download).toHaveBeenCalledTimes(3)
  await get(b)
  expect(download).toHaveBeenCalledTimes(4)
})
it('does not cache upstream errors or corrupt PNGs', async () => {
  const get = await setup()
  download
    .mockResolvedValueOnce(new Response('missing', { status: 404 }))
    .mockResolvedValueOnce(new Response('bad', { headers: { 'Content-Type': 'image/png' } }))
    .mockResolvedValueOnce(response())
  const path = '7/1/1.png'
  expect((await get(path)).statusCode).toBe(502)
  expect((await get(path)).statusCode).toBe(502)
  expect((await get(path)).statusCode).toBe(200)
})
