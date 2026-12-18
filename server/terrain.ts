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
    directory = process.env.TERRAIN_CACHE || '.cache/terrain/tiles',
    capacity = 5 * 1024 ** 3,
    download = fetch,
  } = {},
) {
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
    app.log.info({ ...metrics, cacheBytes: size, entries: files.size }, 'Terrain cache')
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
          if (!/^\d+-\d+-\d+\.png$/.test(name)) continue
          const info = await stat(join(directory, name))
          entries.push({ name, time: info.mtimeMs, bytes: info.size })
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
      const data = await readFile(file).catch(() => undefined)
      if (data && valid(data)) {
        metrics.hits++
        if (files.has(name)) {
          files.delete(name)
          files.set(name, bytes)
          const now = new Date()
          await utimes(file, now, now).catch(() => {})
        }
        return data
      }
      if (files.delete(name)) size -= bytes
    }
    if (active >= 12) await new Promise<void>((resolve) => queue.push(resolve))
    else active++
    try {
      const response = await download(
        'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + path,
        {
          signal: AbortSignal.timeout(6000),
          redirect: 'error',
        },
      )
      if (
        !response.ok ||
        !response.headers.get('content-type')?.startsWith('image/png') ||
        Number(response.headers.get('content-length')) > maxTile
      ) {
        await response.body?.cancel()
        throw Error('Terrain unavailable')
      }
      const data = Buffer.from(await response.arrayBuffer())
      if (!valid(data)) throw Error('Invalid terrain tile')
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
    '/api/v1/terrain/:z/:x/:y.png',
    {
      config: { rateLimit: { max: 600, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const { z, x, y } = req.params
      if (
        ![z, x, y].every((n) => /^(0|[1-9]\d{0,3})$/.test(n)) ||
        +z < 4 ||
        +z > 11 ||
        +x >= 2 ** +z ||
        +y >= 2 ** +z
      )
        return reply.code(400).send({ code: 'INVALID_TILE' })
      const name = [z, x, y].join('-') + '.png'
      const start = Date.now()
      metrics.requests++
      let work = pending.get(name)
      if (work) metrics.joined++
      if (!work) {
        if (pending.size >= 96) {
          metrics.failed++
          return reply.code(503).send({ code: 'TERRAIN_BUSY' })
        }
        work = tile(name, [z, x, y].join('/') + '.png').finally(() => pending.delete(name))
        pending.set(name, work)
      }
      try {
        const data = await work
        return reply.header('Cache-Control', 'public, max-age=2592000').type('image/png').send(data)
      } catch {
        metrics.failed++
        return reply.code(502).send({ code: 'TERRAIN_UNAVAILABLE' })
      } finally {
        metrics.elapsedMs += Date.now() - start
      }
    },
  )
}
