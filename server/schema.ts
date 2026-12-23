import { sql } from 'drizzle-orm'
import {
  pgTable,
  text,
  boolean,
  timestamp,
  uuid,
  integer,
  date,
  doublePrecision,
  unique,
  index,
  primaryKey,
  foreignKey,
  check,
} from 'drizzle-orm/pg-core'

const time = (name: string) => timestamp(name, { withTimezone: true })
const authFields = () => ({
  id: text('id').primaryKey(),
  createdAt: time('created_at').defaultNow().notNull(),
  updatedAt: time('updated_at')
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
})
export const user = pgTable('user', {
  ...authFields(),
  name: text('name').notNull(),
  email: text('email').unique().notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
})
const owner = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' })
export const session = pgTable(
  'session',
  {
    ...authFields(),
    userId: owner(),
    token: text('token').unique().notNull(),
    expiresAt: time('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
  },
  (t) => [index().on(t.userId)],
)
export const account = pgTable(
  'account',
  {
    ...authFields(),
    userId: owner(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    password: text('password'),
    scope: text('scope'),
    accessTokenExpiresAt: time('access_token_expires_at'),
    refreshTokenExpiresAt: time('refresh_token_expires_at'),
  },
  (t) => [index().on(t.userId), unique().on(t.providerId, t.accountId)],
)
export const verification = pgTable(
  'verification',
  {
    ...authFields(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: time('expires_at').notNull(),
  },
  (t) => [index().on(t.identifier)],
)

export const countries = pgTable('countries', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  continent: text('continent').notNull(),
})
const country = () =>
  text('country_code')
    .notNull()
    .references(() => countries.code)
const id = () => uuid('id').primaryKey().defaultRandom()
export const marks = pgTable(
  'visited_countries',
  {
    userId: owner(),
    code: country(),
    year: integer('year'),
    years: integer('years').array().notNull().default([]),
    version: uuid('version').defaultRandom().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.code] }),
    check('year_range', sql`${t.year} between 1 and 9999`),
  ],
)
export const places = pgTable(
  'places',
  {
    id: integer('id').primaryKey(),
    name: text('name').notNull(),
    region: text('region').notNull(),
    code: country(),
    longitude: doublePrecision('longitude').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    population: integer('population').notNull(),
    kind: text('kind').notNull().default('settlement'),
    city: text('city').notNull().default(''),
    context: text('context').notNull().default(''),
  },
  (t) => [index('places_point_idx').using('gist', sql`point(${t.longitude}, ${t.latitude})`)],
)
export const placeNames = pgTable(
  'place_names',
  {
    term: text('term').notNull(),
    aliases: text('aliases').notNull().default('[]'),
    placeId: integer('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.term, t.placeId] }),
    index('place_alias_id').on(t.placeId),
    index('place_prefix').on(t.term.op('text_pattern_ops')),
  ],
)

export const placeSources = pgTable('place_sources', {
  source: text('source').primaryKey(),
  placeId: integer('place_id').notNull(),
})
export const placeTokens = pgTable(
  'place_tokens',
  {
    token: text('token').notNull(),
    placeId: integer('place_id').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.token, t.placeId] }),
    index('token_prefix').on(t.token.op('text_pattern_ops')),
  ],
)
export const placeWords = pgTable(
  'place_words',
  {
    word: text('word').primaryKey(),
  },
  (t) => [index('word_similarity').using('gist', sql`${t.word} gist_trgm_ops`)],
)

export const plans = pgTable(
  'country_plans',
  {
    userId: owner(),
    code: country(),
    note: text('note').notNull().default(''),
    completedAt: time('completed_at'),
    version: uuid('version').defaultRandom().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.code] })],
)

export const trips = pgTable(
  'trips',
  {
    id: id(),
    userId: owner(),
    version: uuid('version').defaultRandom().notNull(),
    favorite: boolean('favorite').notNull().default(false),
    requestKey: uuid('request_key'),
    requestHash: text('request_hash'),
    coverPhotoId: uuid('cover_photo_id'),
    title: text('title'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    type: text('type', {
      enum: ['City break', 'Trekking', 'Mountains', 'Cycling', 'Road trip', 'Holiday'],
    }),
  },
  (t) => [
    unique().on(t.userId, t.id),
    index().on(t.userId, t.startDate),
    unique().on(t.userId, t.requestKey),
    check('trip_dates', sql`${t.startDate} <= ${t.endDate}`),
  ],
)
export const stops = pgTable(
  'trip_stops',
  {
    id: id(),
    userId: owner(),
    tripId: uuid('trip_id').notNull(),
    placeId: integer('place_id'),
    geonameId: integer('geoname_id'),
    ordinal: integer('ordinal').notNull(),
    name: text('name').notNull(),
    code: country(),
    longitude: doublePrecision('longitude').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    note: text('note'),
  },
  (t) => [
    unique().on(t.userId, t.id),
    unique().on(t.tripId, t.ordinal),
    foreignKey({
      columns: [t.userId, t.tripId],
      foreignColumns: [trips.userId, trips.id],
    }).onDelete('cascade'),
    check(
      'coordinates',
      sql`${t.longitude} between -180 and 180 and ${t.latitude} between -90 and 90`,
    ),
  ],
)
export const photos = pgTable(
  'photos',
  {
    id: id(),
    userId: owner(),
    stopId: uuid('stop_id').notNull(),
    objectKey: text('object_key').notNull().unique(),
    format: text('format'),
    bytes: integer('bytes'),
    digest: text('digest'),
    requestKey: uuid('request_key'),
    status: text('status', { enum: ['pending', 'processing', 'ready', 'failed'] })
      .default('pending')
      .notNull(),
    error: text('error'),
    createdAt: time('created_at').defaultNow().notNull(),
    width: integer('width'),
    height: integer('height'),
  },
  (t) => [
    index().on(t.userId, t.stopId),
    unique().on(t.userId, t.requestKey),
    unique().on(t.stopId, t.digest),
    index().on(t.status, t.createdAt),
    foreignKey({
      columns: [t.userId, t.stopId],
      foreignColumns: [stops.userId, stops.id],
    }).onDelete('cascade'),
  ],
)

export const photoCleanup = pgTable('photo_cleanup', {
  key: text('object_key').primaryKey(),
  queuedAt: time('queued_at').defaultNow().notNull(),
})
