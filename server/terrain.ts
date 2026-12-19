import { mkdir, readFile, readdir, rename, stat, unlink, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'

const maxTile = 512 * 1024
function valid(data: Buffer) {
  return (
    data.length >= 45 &&
    data.length <= maxTile &&
    data.subarray(0, 16).toString('hex') === '89504e470d0a1a0a0000000d49484452' &&
    data.readUInt32BE(16) === 256 &&
    data.readUInt32BE(20) === 256 &&
    data.subarray(-12).toString('hex') === '0000000049454e44ae426082'
  )
}

export function terrainRoutes(
  app: FastifyInstance,
  {
    vector = false,
    directory = join(process.env.TERRAIN_CACHE || '.cache/terrain/tiles', vector ? 'streets' : ''),
    capacity = (vector ? 2 : 5) * 1024 ** 3,
    download = fetch,
  }: { vector?: boolean; directory?: string; capacity?: number; download?: typeof fetch } = {},
) {
  const extension = vector ? '.pbf' : '.png'
  const mime = vector ? 'application/vnd.mapbox-vector-tile' : 'image/png'
  const validate = vector ? validVector : valid
  const headers = { 'User-Agent': 'Globemory/1.0 (+https://globemory.com)' }
  let planet: Promise<string> | undefined
  let refresh = 0
  async function source() {
    if (!planet || Date.now() > refresh) {
      refresh = Date.now() + 3600000
      planet = download('https://tiles.openfreemap.org/planet', {
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
      })
        .then(async (response) => {
          if (!response.ok) throw Error('Missing TileJSON')
          const url = ((await response.json()) as { tiles?: string[] }).tiles?.[0]
          const version =
            typeof url === 'string' &&
            /^https:\/\/tiles\.openfreemap\.org\/planet\/([a-zA-Z0-9_-]+)\//.exec(url)?.[1]
          if (!version) throw Error('Unknown tile source')
          return 'https://tiles.openfreemap.org/planet/' + version + '/'
        })
        .catch((e) => {
          planet = undefined
          throw e
        })
    }
    return planet
  }
  const files = new Map<string, number>()
  const pending = new Map<string, Promise<Buffer>>()
  const queue: (() => void)[] = []
  let active = 0,
    size = 0
  let ready: Promise<void> | undefined

  // Aggregate only. Coordinates, user identifiers and request paths stay out of logs.
  const metrics = { requests: 0, hits: 0, joined: 0, failed: 0, elapsedMs: 0 }
  const monitor = setInterval(() => {
    if (!metrics.requests) return
    app.log.info(
      { ...metrics, cacheBytes: size, entries: files.size },
      vector ? 'Street cache' : 'Terrain cache',
    )
    metrics.requests = metrics.hits = metrics.joined = metrics.failed = metrics.elapsedMs = 0
  }, 60000).unref()
  app.addHook('onClose', async () => {
    clearInterval(monitor)
  })

  async function restore() {
    await mkdir(directory, { recursive: true })
    const entries: { name: string; time: number; bytes: number }[] = []
    const names = (await readdir(directory)).values()
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        for (const name of names) {
          if (!/^\d+-\d+-\d+\.(png|pbf)$/.test(name) || !name.endsWith(extension)) continue
          const info = await stat(join(directory, name))
          entries.push({ name, time: info.atimeMs, bytes: info.size })
        }
      }),
    )
    for (const { name, bytes } of entries.sort((a, b) => a.time - b.time)) {
      files.set(name, bytes)
      size += bytes
    }
  }

  async function tile(name: string, path: string) {
    await (ready ??= restore().catch((error) => {
      ready = undefined
      throw error
    }))
    const file = join(directory, name)
    const bytes = files.get(name)
    if (bytes !== undefined) {
      const modified = vector ? (await stat(file).catch(() => null))?.mtime : undefined
      const fresh = !vector || (modified && Date.now() - modified.getTime() < 86400000)
      const data = fresh ? await readFile(file).catch(() => undefined) : undefined
      if (data && validate(data)) {
        metrics.hits++
        if (files.has(name)) {
          files.delete(name)
          files.set(name, bytes)
          const now = new Date()
          await utimes(file, now, modified ?? now).catch(() => {})
        }
        return data
      }
      if (files.delete(name)) {
        size -= bytes
        await unlink(file).catch(() => {})
      }
    }
    if (active >= (vector ? 4 : 12)) await new Promise<void>((resolve) => queue.push(resolve))
    else active++
    try {
      const response = await download(
        (vector ? await source() : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/') +
          path,
        {
          ...(vector ? { headers } : {}),
          signal: AbortSignal.timeout(6000),
          redirect: 'error',
        },
      )
      if (
        !response.ok ||
        !response.headers.get('content-type')?.startsWith(mime) ||
        Number(response.headers.get('content-length')) > (vector ? maxVector : maxTile)
      ) {
        await response.body?.cancel()
        throw Error('Terrain unavailable')
      }
      const data = await limited(response, vector ? maxVector : maxTile)
      if (!validate(data)) throw Error('Invalid tile')
      if (vector) {
        const cache = response.headers.get('cache-control') ?? ''
        if (
          /no-store|private|no-cache/.test(cache) ||
          Number(cache.match(/max-age=(\d+)/)?.[1] ?? 0) < 86400
        )
          return data
      }
      await writeFile(file + '.tmp', data)
      await rename(file + '.tmp', file)
      files.set(name, data.length)
      size += data.length
      while (size > capacity && files.size) {
        const [old, length] = files.entries().next().value!
        files.delete(old)
        size -= length
        await unlink(join(directory, old))
      }
      return data
    } finally {
      const next = queue.shift()
      if (next) next()
      else active--
    }
  }

  app.get<{ Params: { z: string; x: string; y: string } }>(
    vector ? '/api/v1/map/tiles/:z/:x/:y.pbf' : '/api/v1/terrain/:z/:x/:y.png',
    {
      config: { rateLimit: { max: 600, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const { z, x, y } = req.params
      if (
        ![z, x, y].every((n) => /^(0|[1-9]\d{0,4})$/.test(n)) ||
        +z < (vector ? 6 : 4) ||
        +z > (vector ? 14 : 11) ||
        +x >= 2 ** +z ||
        +y >= 2 ** +z
      )
        return reply.code(400).send({ code: 'INVALID_TILE' })
      const name = [z, x, y].join('-') + extension
      const start = Date.now()
      metrics.requests++
      let work = pending.get(name)
      if (work) metrics.joined++
      if (!work) {
        if (pending.size >= 96) {
          metrics.failed++
          return reply.code(503).send({ code: vector ? 'MAP_BUSY' : 'TERRAIN_BUSY' })
        }
        work = tile(name, [z, x, y].join('/') + extension).finally(() => pending.delete(name))
        pending.set(name, work)
      }
      try {
        const data = await work
        return reply
          .header('Cache-Control', vector ? 'private, no-store' : 'public, max-age=2592000')
          .type(mime)
          .send(data)
      } catch {
        metrics.failed++
        return reply.code(502).send({ code: vector ? 'MAP_UNAVAILABLE' : 'TERRAIN_UNAVAILABLE' })
      } finally {
        metrics.elapsedMs += Date.now() - start
      }
    },
  )
}

const maxVector = 4 * 1024 * 1024
// MVT consists of repeated length-delimited layer messages (field 3).
function validVector(data: Buffer) {
  if (!data.length || data.length > maxVector) return false
  let i = 0
  while (i < data.length) {
    if (data[i++] !== 26) return false
    let size = 0,
      shift = 0,
      byte: number
    do {
      if (i >= data.length || shift > 21) return false
      byte = data[i++]
      size += (byte & 127) << shift
      shift += 7
    } while (byte & 128)
    if (!size || i + size > data.length) return false
    i += size
  }
  return true
}
async function limited(response: Response, limit: number) {
  const reader = response.body?.getReader()
  if (!reader) throw Error('No body')
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return Buffer.concat(chunks, total)
    total += value.length
    if (total > limit) {
      await reader.cancel()
      throw Error('Tile too large')
    }
    chunks.push(value)
  }
}
