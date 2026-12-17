import { and, eq, inArray, sql, getTableColumns } from 'drizzle-orm'
import { z } from 'zod'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { UserTrip } from '../src/domain/journal.js'
import { countries, marks, trips, stops, photos } from './schema.js'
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
const changed = () => Object.assign(Error('Country mark changed'), { statusCode: 412 })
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
    title: label,
    startDate: date,
    endDate: date.optional(),
    type: z.enum(trips.type.enumValues).optional(),
    stops: z
      .array(
        z.strictObject({
          id: z.uuid().optional(),
          name: label,
          countryCode: code,
          position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
          note: z.string().trim().max(5000).optional(),
        }),
      )
      .min(1)
      .max(200),
  })
  .refine((t) => !t.endDate || t.endDate >= t.startDate)
const missing = () => Object.assign(Error('Not found'), { statusCode: 404 })
const invalid = () => Object.assign(Error('Invalid data'), { statusCode: 400 })

type Query = Pick<Database, 'select'>
async function readTrips(db: Query, userId: string, id?: string) {
  const rows = await db
    .select({
      trip: getTableColumns(trips),
      stop: getTableColumns(stops),
      country: getTableColumns(countries),
      photo: photos.id,
    })
    .from(trips)
    .innerJoin(stops, eq(stops.tripId, trips.id))
    .innerJoin(countries, eq(stops.code, countries.code))
    .leftJoin(photos, eq(photos.stopId, stops.id))
    .where(and(eq(trips.userId, userId), id ? eq(trips.id, id) : undefined))
    .orderBy(trips.startDate, trips.id, stops.ordinal, photos.id)
  const result: UserTrip[] = []
  for (const { trip, stop, country, photo } of rows) {
    if (result.at(-1)?.id !== trip.id)
      result.push({
        id: trip.id,
        title: trip.title,
        startDate: trip.startDate,
        endDate: trip.endDate ?? undefined,
        type: trip.type ?? undefined,
        stops: [],
      })
    const list = result.at(-1)!.stops
    if (list.at(-1)?.id !== stop.id)
      list.push({
        id: stop.id,
        place: { id: stop.id, name: stop.name, country, position: [stop.longitude, stop.latitude] },
        note: stop.note ?? undefined,
        photoIds: [],
      })
    if (photo) list.at(-1)!.photoIds.push(photo)
  }
  return result
}

async function save(db: Database, userId: string, body: unknown, id?: string) {
  const { stops: items, ...trip } = tripInput.parse(body)
  const ids = items.flatMap((s) => (s.id ? [s.id] : []))
  if ((!id && ids.length) || new Set(ids).size !== ids.length) throw invalid()
  return db.transaction(async (tx) => {
    const data = { ...trip, endDate: trip.endDate ?? null, type: trip.type ?? null }
    const [saved] = id
      ? await tx
          .update(trips)
          .set(data)
          .where(and(eq(trips.id, id), eq(trips.userId, userId)))
          .returning()
      : await tx
          .insert(trips)
          .values({ ...data, userId })
          .returning()
    if (!saved) throw missing()
    const tripId = saved.id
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
    if (id) {
      // Temporarily move existing stops out of the final ordinal range so swaps preserve IDs.
      const old = await tx
        .update(stops)
        .set({ ordinal: sql`-${stops.ordinal}-1` })
        .where(belongs)
        .returning({ id: stops.id })
      if (ids.some((key) => !old.some((row) => row.id === key))) throw missing()
      const removed = old.filter((row) => !ids.includes(row.id)).map((row) => row.id)
      if (removed.length) await tx.delete(stops).where(and(belongs, inArray(stops.id, removed)))
    }
    for (const [ordinal, item] of items.entries()) {
      const [longitude, latitude] = item.position
      const values = {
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
) {
  app.decorateRequest('owner', '')
  app.addHook('preHandler', async (req) => {
    req.owner = await authorize(req)
  })
  app.get('/countries', () => db.select().from(countries).orderBy(countries.name))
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
    const insert = db.insert(marks).values({ userId: req.owner, code: key, year, years })
    const write = version
      ? db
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
  app.get('/trips/:id', async (req) => {
    const [trip] = await readTrips(db, req.owner, tripId(req))
    if (!trip) throw missing()
    return trip
  })
  app.post('/trips', async (req, reply) =>
    reply.code(201).send(await save(db, req.owner, req.body)),
  )
  app.put('/trips/:id', (req) => save(db, req.owner, req.body, tripId(req)))
  app.delete('/trips/:id', async (req, reply) => {
    const deleted = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId(req)), eq(trips.userId, req.owner)))
      .returning()
    if (!deleted.length) throw missing()
    reply.code(204).send()
  })
}
declare module 'fastify' {
  interface FastifyRequest {
    owner: string
  }
}
