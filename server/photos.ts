import multipart from '@fastify/multipart'
import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { open, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { and, eq, sql, inArray } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Database } from './db.js'
import type { Config } from './config.js'
import { photos, stops, trips } from './schema.js'
import { diskFull } from './disk.js'
import { photoPath, photoWorker } from './photoWorker.js'

const fail = (statusCode: number) => Object.assign(Error('Photo request failed'), { statusCode })
const param = (req: FastifyRequest) => z.object({ id: z.uuid() }).parse(req.params).id
type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]
async function lock(tx: Tx, req: FastifyRequest, id: string, check = true) {
  const [trip] = await tx
    .select()
    .from(trips)
    .where(and(eq(trips.id, id), eq(trips.userId, req.owner)))
    .for('update')
  if (!trip) throw fail(404)
  if (check && req.headers['if-match'] !== JSON.stringify(trip.version)) throw fail(412)
  return trip
}
export function photoRoutes(app: FastifyInstance, db: Database, config: Config) {
  const root = config.photoRoot
  const wake = photoWorker(app, db, root)
  const max = 25 * 1024 * 1024
  app.register(multipart, { limits: { files: 1, fields: 0, fileSize: max + 1 } })
  app.post('/photos/check-duplicates', async (req) => {
    const { digests } = z
      .object({ digests: z.array(z.string().regex(/^[a-f0-9]{64}$/)).max(200) })
      .parse(req.body)
    const duplicates = digests.length
      ? await db
          .select({ digest: photos.digest, tripId: stops.tripId, stopId: photos.stopId })
          .from(photos)
          .innerJoin(stops, eq(stops.id, photos.stopId))
          .where(
            and(
              eq(photos.userId, req.owner),
              inArray(photos.digest, digests),
              sql`${photos.status} <> 'failed'`,
            ),
          )
      : []
    const { rows } = await db.execute<{ tripId: string; count: number; bytes: number }>(sql`
      SELECT s.trip_id AS "tripId", count(*)::int AS count,coalesce(sum(bytes),0)::float8 AS bytes
      FROM photos p JOIN trip_stops s ON s.id=p.stop_id WHERE p.user_id=${req.owner} GROUP BY s.trip_id`)
    const { photoLimit, tripLimit, storageLimit } = config
    return { duplicates, usage: rows, photoLimit, tripLimit, storageLimit }
  })
  async function owned(req: FastifyRequest) {
    const [p] = await db
      .select({ photo: photos, tripId: stops.tripId })
      .from(photos)
      .innerJoin(stops, eq(stops.id, photos.stopId))
      .where(and(eq(photos.userId, req.owner), eq(photos.id, param(req))))
    if (!p) throw fail(404)
    return p
  }
  app.post(
    '/stops/:id/photos',
    { bodyLimit: max + 65536, config: { rateLimit: { max: 150, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const stopId = param(req)
      const requestKey = z.uuid().parse(req.headers['idempotency-key'])
      const cover = z.object({ cover: z.literal('1').optional() }).parse(req.query).cover
      const [stop] = await db
        .select()
        .from(stops)
        .where(and(eq(stops.userId, req.owner), eq(stops.id, stopId)))
      if (!stop) throw fail(404)
      if (!req.isMultipart()) throw fail(415)
      if (await diskFull(config)) throw fail(507)
      const key = randomUUID()
      const temp = join(root, 'staging', key)
      const hash = createHash('sha256')
      let bytes = 0
      const header = Buffer.alloc(12)
      try {
        for await (const part of req.parts()) {
          if (part.type !== 'file' || part.fieldname !== 'file') throw fail(400)
          part.file.on('data', (chunk: Buffer) => {
            if (bytes < header.length) chunk.copy(header, bytes, 0, header.length - bytes)
            hash.update(chunk)
            bytes += chunk.length
          })
          await pipeline(part.file, createWriteStream(temp, { flags: 'wx', mode: 0o600 }))
          if (part.file.truncated || bytes > max) throw fail(413)
        }
        if (!bytes) throw fail(400)
        // Reject unrelated files before retaining any bytes. The decoder
        // still checks the actual codec and pixel dimensions.
        const magic = header.toString('hex')
        if (
          !magic.startsWith('ffd8ff') &&
          !magic.startsWith('89504e470d0a1a0a') &&
          !(
            header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP'
          ) &&
          header.toString('ascii', 4, 8) !== 'ftyp'
        )
          throw fail(415)
        const digest = hash.digest('hex')
        const result = await db.transaction(async (tx) => {
          await tx.execute(sql`SELECT id FROM "user" WHERE id=${req.owner} FOR UPDATE`)
          const trip = await lock(tx, req, stop.tripId, false)
          const valid = await tx
            .select()
            .from(stops)
            .where(and(eq(stops.id, stopId), eq(stops.tripId, trip.id)))
          if (!valid.length) throw fail(404)
          const [existing] = await tx
            .select()
            .from(photos)
            .where(
              and(
                eq(photos.userId, req.owner),
                sql`(${photos.requestKey}=${requestKey} OR (${photos.stopId}=${stopId} AND ${photos.digest}=${digest}))`,
              ),
            )
            .orderBy(sql`(${photos.requestKey}=${requestKey}) DESC`)
          if (existing && (existing.stopId !== stopId || existing.digest !== digest))
            throw fail(409)
          if (!existing) {
            const {
              rows: [usage],
            } = await tx.execute<{ total: number; size: string; local: number }>(sql`
            SELECT count(*)::int AS total,coalesce(sum(bytes),0) AS size,count(*) FILTER(WHERE s.trip_id=${trip.id})::int AS local
            FROM photos p JOIN trip_stops s ON s.id=p.stop_id WHERE p.user_id=${req.owner}`)
            if (
              usage.total >= config.photoLimit ||
              usage.local >= config.tripLimit ||
              Number(usage.size) + bytes > config.storageLimit
            )
              throw fail(413)
            await tx.insert(photos).values({
              id: key,
              userId: req.owner,
              stopId,
              objectKey: key,
              requestKey,
              digest,
              bytes,
            })
            await rename(temp, photoPath(root, key, 'originals'))
          } else if (existing.status === 'failed') {
            await tx
              .update(photos)
              .set({ status: 'pending', error: null })
              .where(eq(photos.id, existing.id))
          }
          const id = existing?.id ?? key
          if (
            !existing ||
            existing.status === 'failed' ||
            (cover && existing.requestKey !== requestKey)
          )
            await tx
              .update(trips)
              .set({
                version: sql`gen_random_uuid()`,
                coverPhotoId: cover
                  ? id
                  : (trip.coverPhotoId ??
                    sql`coalesce((select p.id from photos p join trip_stops s on p.stop_id=s.id where s.trip_id=${trip.id} and p.status='ready' order by s.ordinal,p.created_at,p.id limit 1),${id}::uuid)`),
              })
              .where(eq(trips.id, trip.id))
          return { id, status: existing?.status === 'ready' ? 'ready' : 'pending' }
        })
        wake()
        return reply.code(result.status === 'ready' ? 200 : 202).send(result)
      } finally {
        await rm(temp, { force: true })
      }
    },
  )
  app.get('/photos/:id', async (req) => {
    const {
      photo: { id, status, width, height, error, stopId },
    } = await owned(req)
    return { id, status, width, height, error, stopId }
  })
  for (const name of ['thumbnail', 'display'] as const)
    app.get('/photos/:id/' + name, async (req, reply) => {
      const { photo } = await owned(req)
      if (photo.status !== 'ready') throw fail(404)
      const file = await open(
        photoPath(root, photo.objectKey, name === 'thumbnail' ? 'thumbnails' : 'display'),
      ).catch(() => {
        throw fail(404)
      })
      return reply
        .type('image/webp')
        .header('Cross-Origin-Resource-Policy', 'same-origin')
        .send(file.createReadStream())
    })
  app.put('/trips/:id/cover', async (req, reply) => {
    const { photoId } = z.object({ photoId: z.uuid() }).parse(req.body)
    await db.transaction(async (tx) => {
      const trip = await lock(tx, req, param(req))
      const [found] = await tx
        .select()
        .from(photos)
        .innerJoin(stops, eq(photos.stopId, stops.id))
        .where(and(eq(photos.id, photoId), eq(stops.tripId, trip.id), eq(photos.status, 'ready')))
      if (!found) throw fail(404)
      await tx
        .update(trips)
        .set({ coverPhotoId: photoId, version: sql`gen_random_uuid()` })
        .where(eq(trips.id, trip.id))
    })
    reply.code(204).send()
  })
  for (const method of ['PATCH', 'DELETE'] as const)
    app.route({
      method,
      url: '/photos/:id',
      handler: async (req, reply) => {
        const { photo, tripId } = await owned(req)
        await db.transaction(async (tx) => {
          await lock(tx, req, tripId)
          if (method === 'DELETE') await tx.delete(photos).where(eq(photos.id, photo.id))
          else {
            const { stopId } = z.object({ stopId: z.uuid() }).parse(req.body)
            const [stop] = await tx
              .select()
              .from(stops)
              .where(and(eq(stops.tripId, tripId), eq(stops.id, stopId)))
            if (!stop) throw fail(404)
            if (
              photo.digest &&
              stopId !== photo.stopId &&
              (
                await tx
                  .select()
                  .from(photos)
                  .where(and(eq(photos.stopId, stopId), eq(photos.digest, photo.digest)))
              ).length
            )
              throw fail(409)
            await tx.update(photos).set({ stopId }).where(eq(photos.id, photo.id))
          }
          await tx
            .update(trips)
            .set({ version: sql`gen_random_uuid()` })
            .where(eq(trips.id, tripId))
        })
        wake()
        reply.code(204).send()
      },
    })
}
