import { photoRoutes } from './photos.js'
import type { Config } from './config.js'
import { createHash } from 'node:crypto'
import { searchPlaces, reversePlaces } from './catalog.js'
import { and, isNull, eq, inArray, sql, getTableColumns } from 'drizzle-orm'
import { z } from 'zod'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { planNoteLimit, type UserTrip } from '../src/domain/journal.js'
import { countries, marks, trips, stops, photos, plans, places } from './schema.js'
import type { Database } from './db.js'

const code = z.string().regex(/^[A-Z]{3}$/)
const visitYear = z
  .number()
  .int()
  .min(1)
  .refine((year) => year <= new Date().getUTCFullYear())
const markInput = z.union([
  z.strictObject({
    years: z.array(visitYear).refine((years) => new Set(years).size === years.length),
  }),
  z.strictObject({ year: visitYear.optional() }),
])
const singleYear = sql`cardinality(${marks.years}) <= 1`
const changed = () => Object.assign(Error('Entry changed'), { statusCode: 412 })
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0]
async function completePlans(tx: Transaction, owner: string, codes: string[]) {
  if (!codes.length) return
  await tx
    .update(plans)
    .set({ completedAt: new Date(), version: sql`gen_random_uuid()` })
    .where(and(eq(plans.userId, owner), inArray(plans.code, codes), isNull(plans.completedAt)))
}
function matchVersion(req: FastifyRequest) {
  const match = req.headers['if-match']
  if (match === undefined) return
  if (!match.startsWith('"') || !match.endsWith('"')) throw invalid()
  return z.uuid().parse(match.slice(1, -1))
}
const label = z.string().trim().min(1).max(200)
const date = z.iso.date().refine((value) => !value.startsWith('0000'))
const tripInput = z
  .strictObject({
    removedStopIds: z.array(z.uuid()).max(200).optional(),
    coverPhotoId: z.uuid().optional(),
    title: label.optional(),
    startDate: date.refine((value) => value <= new Date().toISOString().slice(0, 10)).optional(),
    endDate: date.optional(),
    type: z.enum(trips.type.enumValues).optional(),
    stops: z
      .array(
        z.strictObject({
          id: z.uuid().optional(),
          placeId: z
            .number()
            .int()
            .min(-2147483647)
            .max(2147483647)
            .refine((n) => n !== 0)
            .optional(),
          geonameId: z.number().int().positive().max(2147483647).optional(),
          name: label,
          countryCode: code,
          position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
          note: z.string().trim().max(5000).optional(),
        }),
      )
      .min(1)
      .max(200),
  })
  .refine((t) => !t.startDate || !t.endDate || t.endDate >= t.startDate)
const missing = () => Object.assign(Error('Not found'), { statusCode: 404 })
const invalid = () => Object.assign(Error('Invalid data'), { statusCode: 400 })

type Query = Pick<Database, 'select'>
async function readTrips(db: Query, userId: string, id?: string) {
  const rows = await db
    .select({
      trip: getTableColumns(trips),
      stop: getTableColumns(stops),
      country: getTableColumns(countries),
      photo: { id: photos.id, width: photos.width, height: photos.height, status: photos.status },
    })
    .from(trips)
    .innerJoin(stops, eq(stops.tripId, trips.id))
    .innerJoin(countries, eq(stops.code, countries.code))
    .leftJoin(photos, eq(photos.stopId, stops.id))
    .where(and(eq(trips.userId, userId), id ? eq(trips.id, id) : undefined))
    .orderBy(trips.startDate, trips.id, stops.ordinal, photos.createdAt, photos.id)
  const result: UserTrip[] = []
  for (const { trip, stop, country, photo } of rows) {
    if (result.at(-1)?.id !== trip.id)
      result.push({
        id: trip.id,
        version: trip.version,
        favorite: trip.favorite,
        coverPhotoId: trip.coverPhotoId ?? undefined,
        title: trip.title ?? undefined,
        startDate: trip.startDate ?? undefined,
        endDate: trip.endDate ?? undefined,
        type: trip.type ?? undefined,
        stops: [],
      })
    const list = result.at(-1)!.stops
    if (list.at(-1)?.id !== stop.id)
      list.push({
        id: stop.id,
        placeId: stop.placeId ?? stop.geonameId ?? undefined,
        geonameId: stop.geonameId ?? undefined,
        place: { id: stop.id, name: stop.name, country, position: [stop.longitude, stop.latitude] },
        note: stop.note ?? undefined,
        photoIds: [],
        photos: [],
      })
    if (photo) {
      list.at(-1)!.photos!.push(photo)
      if (photo.status === 'ready') list.at(-1)!.photoIds.push(photo.id)
    }
  }
  for (const trip of result) {
    const ready = trip.stops.flatMap((s) => s.photoIds)
    if (!trip.coverPhotoId || !ready.includes(trip.coverPhotoId)) trip.coverPhotoId = ready[0]
  }
  return result
}

async function lockTrip(tx: Transaction, owner: string, id: string, version?: string) {
  const [trip] = await tx
    .select({ version: trips.version })
    .from(trips)
    .where(and(eq(trips.userId, owner), eq(trips.id, id)))
    .for('update')
  if (!trip) throw missing()
  if (trip.version !== version) throw changed()
}
async function save(db: Database, req: FastifyRequest, id?: string) {
  const userId = req.owner
  const { stops: items, removedStopIds, ...trip } = tripInput.parse(req.body)
  if (!id && removedStopIds) throw invalid()
  const ids = items.flatMap((s) => (s.id ? [s.id] : []))
  if ((!id && ids.length) || new Set(ids).size !== ids.length) throw invalid()
  const requestKey = z.uuid().optional().parse(req.headers['idempotency-key'])
  const requestHash = requestKey
    ? createHash('sha256')
        .update(JSON.stringify([trip, items]))
        .digest('hex')
    : null
  return db.transaction(async (tx) => {
    if (trip.coverPhotoId) {
      if (!id || !ids.length) throw invalid()
      const [cover] = await tx
        .select()
        .from(photos)
        .innerJoin(stops, eq(photos.stopId, stops.id))
        .where(
          and(
            eq(photos.id, trip.coverPhotoId),
            eq(photos.userId, userId),
            eq(stops.tripId, id),
            eq(photos.status, 'ready'),
            inArray(stops.id, ids),
          ),
        )
      if (!cover) throw invalid()
    }
    const data = {
      ...trip,
      title: trip.title ?? null,
      startDate: trip.startDate ?? null,
      endDate: trip.endDate ?? null,
      type: trip.type ?? null,
    }
    let tripId: string
    if (id) {
      await lockTrip(tx, userId, id, matchVersion(req))
      await tx
        .update(trips)
        .set({ ...data, version: sql`gen_random_uuid()` })
        .where(and(eq(trips.id, id), eq(trips.userId, userId)))
      tripId = id
    } else {
      const [saved] = await tx
        .insert(trips)
        .values({ ...data, userId, requestKey, requestHash })
        .onConflictDoNothing({ target: [trips.userId, trips.requestKey] })
        .returning()
      if (!saved && requestKey) {
        const [existing] = await tx
          .select()
          .from(trips)
          .where(and(eq(trips.userId, userId), eq(trips.requestKey, requestKey)))
          .for('update')
        if (!existing || existing.requestHash !== requestHash)
          throw Object.assign(Error('Duplicate key'), { statusCode: 409 })
        return (await readTrips(tx, userId, existing.id))[0]
      }
      tripId = saved.id
    }
    const codes = new Set(items.map((item) => item.countryCode))
    if (
      (
        await tx
          .select()
          .from(countries)
          .where(inArray(countries.code, [...codes]))
      ).length !== codes.size
    )
      throw invalid()
    const belongs = and(eq(stops.userId, userId), eq(stops.tripId, tripId))
    const previous = id ? await tx.select().from(stops).where(belongs) : []
    const catalogIds = items
      .map((item) => item.placeId ?? item.geonameId)
      .filter((id) => id !== undefined)
    const entries = catalogIds.length
      ? await tx.select().from(places).where(inArray(places.id, catalogIds))
      : []
    for (const item of items) {
      const placeId = item.placeId ?? item.geonameId
      if (!placeId) continue
      if (item.geonameId && item.geonameId !== placeId) throw invalid()
      const old = previous.find(
        (row) => row.id === item.id && (row.placeId ?? row.geonameId) === placeId,
      )
      // Preserve the original snapshot when a catalog entry changes or disappears.
      if (
        old &&
        old.code === item.countryCode &&
        old.name === item.name &&
        old.longitude === item.position[0] &&
        old.latitude === item.position[1]
      )
        continue
      const match = entries.find((row) => row.id === placeId)
      if (
        !match ||
        match.code !== item.countryCode ||
        match.name !== item.name ||
        match.longitude !== item.position[0] ||
        match.latitude !== item.position[1]
      )
        throw invalid()
    }
    await completePlans(
      tx,
      userId,
      [...codes].filter((code) => !previous.some((row) => row.code === code)),
    )
    if (id) {
      // Temporarily move existing stops out of the final ordinal range so swaps preserve IDs.
      const old = await tx
        .update(stops)
        .set({ ordinal: sql`-${stops.ordinal}-1` })
        .where(belongs)
        .returning({ id: stops.id })
      if (ids.some((key) => !old.some((row) => row.id === key))) throw missing()
      const removed = old.filter((row) => !ids.includes(row.id)).map((row) => row.id)
      const confirmed = removedStopIds ?? []
      if (confirmed.length !== removed.length || removed.some((key) => !confirmed.includes(key)))
        throw Object.assign(Error('STOP_REMOVAL_NOT_CONFIRMED'), { statusCode: 409 })
      if (removed.length) await tx.delete(stops).where(and(belongs, inArray(stops.id, removed)))
    }
    for (const [ordinal, item] of items.entries()) {
      const [longitude, latitude] = item.position
      const values = {
        placeId: item.placeId ?? item.geonameId ?? null,
        geonameId: item.geonameId ?? (item.placeId && item.placeId > 0 ? item.placeId : null),
        name: item.name,
        code: item.countryCode,
        longitude,
        latitude,
        note: item.note ?? null,
        ordinal,
      }
      if (item.id)
        await tx
          .update(stops)
          .set(values)
          .where(and(belongs, eq(stops.id, item.id)))
      else await tx.insert(stops).values({ ...values, tripId, userId })
    }
    return (await readTrips(tx, userId, tripId))[0]
  })
}
export function journalRoutes(
  app: FastifyInstance,
  db: Database,
  authorize: (req: FastifyRequest) => Promise<string>,
  config: Config,
) {
  app.decorateRequest('owner', '')
  app.addHook('onRequest', async (req) => {
    req.owner = await authorize(req)
  })
  photoRoutes(app, db, config)
  app.get('/countries', () => db.select().from(countries).orderBy(countries.name))
  app.get('/places', (req) => searchPlaces(db, req.query))
  app.post('/places/reverse', (req) => reversePlaces(db, req.body))
  const planFields = {
    code: plans.code,
    note: plans.note,
    version: plans.version,
    completedAt: plans.completedAt,
  }
  app.get('/country-plans', (req) =>
    db.select(planFields).from(plans).where(eq(plans.userId, req.owner)),
  )
  app.put('/country-plans/:code', async (req, reply) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const { note } = z.strictObject({ note: z.string().trim().max(planNoteLimit) }).parse(req.body)
    const version = matchVersion(req)
    const [country] = await db.select().from(countries).where(eq(countries.code, key))
    if (!country) throw invalid()
    const [saved] = await (version
      ? db
          .update(plans)
          .set({ note, completedAt: null, version: sql`gen_random_uuid()` })
          .where(and(eq(plans.userId, req.owner), eq(plans.code, key), eq(plans.version, version)))
          .returning(planFields)
      : db
          .insert(plans)
          .values({ userId: req.owner, code: key, note })
          .onConflictDoNothing()
          .returning(planFields))
    if (!saved) throw changed()
    reply.header('ETag', '"' + saved.version + '"')
    return saved
  })
  app.delete('/country-plans/:code', async (req, reply) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const version = matchVersion(req)
    if (!version) throw changed()
    const deleted = await db
      .delete(plans)
      .where(and(eq(plans.userId, req.owner), eq(plans.code, key), eq(plans.version, version)))
      .returning()
    if (!deleted.length) throw changed()
    reply.code(204).send()
  })
  app.get('/country-marks', async (req) => {
    const rows = await db
      .select({ country: getTableColumns(countries), years: marks.years, version: marks.version })
      .from(marks)
      .innerJoin(countries, eq(marks.code, countries.code))
      .where(eq(marks.userId, req.owner))
      .orderBy(countries.name)
    return rows.map((mark) => ({ ...mark, year: mark.years.at(-1) }))
  })
  app.put('/country-marks/:code', async (req, reply) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const input = markInput.parse(req.body)
    const legacy = !('years' in input)
    const years = legacy ? (input.year ? [input.year] : []) : input.years.sort((a, b) => a - b)
    const year = years.at(-1) ?? null
    const version = matchVersion(req)
    const [country] = await db.select().from(countries).where(eq(countries.code, key))
    if (!country) throw invalid()
    const values = { year, years, version: sql<string>`gen_random_uuid()` }
    const owned = and(eq(marks.userId, req.owner), eq(marks.code, key))
    // A stale update must never recreate a mark deleted by another device.
    const saved = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ years: marks.years })
        .from(marks)
        .where(owned)
        .for('update')
      const insert = tx.insert(marks).values({ userId: req.owner, code: key, year, years })
      const write = version
        ? tx
            .update(marks)
            .set(values)
            .where(and(owned, eq(marks.version, version), legacy ? singleYear : undefined))
        : legacy
          ? insert.onConflictDoUpdate({
              target: [marks.userId, marks.code],
              set: values,
              setWhere: singleYear,
            })
          : insert.onConflictDoNothing()
      const [saved] = await write.returning()
      if (!saved) throw changed()
      if (!before || years.some((year) => !before.years.includes(year)))
        await completePlans(tx, req.owner, [key])
      return saved
    })
    reply.header('ETag', '"' + saved.version + '"')
    return { country, years, year: year ?? undefined, version: saved.version }
  })
  app.delete('/country-marks/:code', async (req, reply) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const version = matchVersion(req)
    const owned = and(eq(marks.userId, req.owner), eq(marks.code, key))
    const deleted = await db
      .delete(marks)
      .where(and(owned, version ? eq(marks.version, version) : singleYear))
      .returning()
    if (!deleted.length) {
      if (version || (await db.select().from(marks).where(owned)).length) throw changed()
      throw missing()
    }
    reply.code(204).send()
  })
  const tripId = (req: FastifyRequest) => z.object({ id: z.uuid() }).parse(req.params).id
  app.get('/trips', (req) => readTrips(db, req.owner))
  app.get('/trips/:id', async (req, reply) => {
    const [trip] = await readTrips(db, req.owner, tripId(req))
    if (!trip) throw missing()
    reply.header('ETag', '"' + trip.version + '"')
    return trip
  })
  // Up to 200 notes of 5,000 Unicode characters, plus their place metadata.
  const tripOptions = { bodyLimit: 5 * 1024 * 1024 }
  app.post('/trips', tripOptions, async (req, reply) => {
    const trip = await save(db, req)
    return reply
      .header('ETag', '"' + trip.version + '"')
      .code(201)
      .send(trip)
  })
  app.put('/trips/:id', tripOptions, async (req, reply) => {
    const trip = await save(db, req, tripId(req))
    reply.header('ETag', '"' + trip.version + '"')
    return trip
  })
  app.put('/trips/:id/favorite', async (req, reply) => {
    const id = tripId(req)
    const { favorite } = z.strictObject({ favorite: z.boolean() }).parse(req.body)
    const trip = await db.transaction(async (tx) => {
      await lockTrip(tx, req.owner, id, matchVersion(req))
      await tx
        .update(trips)
        .set({ favorite, version: sql`gen_random_uuid()` })
        .where(and(eq(trips.id, id), eq(trips.userId, req.owner)))
      return (await readTrips(tx, req.owner, id))[0]
    })
    reply.header('ETag', JSON.stringify(trip.version))
    return trip
  })
  app.delete('/trips/:id', async (req, reply) => {
    const id = tripId(req)
    await db.transaction(async (tx) => {
      await lockTrip(tx, req.owner, id, matchVersion(req))
      await tx.delete(trips).where(and(eq(trips.id, id), eq(trips.userId, req.owner)))
    })
    reply.code(204).send()
  })
}
declare module 'fastify' {
  interface FastifyRequest {
    owner: string
  }
}
