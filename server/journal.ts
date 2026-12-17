import { and, eq, inArray, sql, getTableColumns } from 'drizzle-orm'
import { z } from 'zod'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { UserTrip, VisitedCountry } from '../src/domain/journal.js'
import { countries, marks, trips, stops, photos } from './schema.js'
import type { Database } from './db.js'

const code = z.string().regex(/^[A-Z]{3}$/)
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
  app.get('/country-marks', async (req) => {
    const rows = await db
      .select({ country: getTableColumns(countries), year: marks.year })
      .from(marks)
      .innerJoin(countries, eq(marks.code, countries.code))
      .where(eq(marks.userId, req.owner))
      .orderBy(countries.name)
    return rows.map(({ country, year }): VisitedCountry => ({ country, year: year ?? undefined }))
  })
  app.put('/country-marks/:code', async (req) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const { year = null } = z
      .strictObject({ year: z.number().int().min(1).max(9999).optional() })
      .parse(req.body)
    const [country] = await db.select().from(countries).where(eq(countries.code, key))
    if (!country) throw invalid()
    await db
      .insert(marks)
      .values({ userId: req.owner, code: key, year })
      .onConflictDoUpdate({ target: [marks.userId, marks.code], set: { year } })
    return { country, year: year ?? undefined }
  })
  app.delete('/country-marks/:code', async (req, reply) => {
    const { code: key } = z.object({ code }).parse(req.params)
    const deleted = await db
      .delete(marks)
      .where(and(eq(marks.userId, req.owner), eq(marks.code, key)))
      .returning()
    if (!deleted.length) throw missing()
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
