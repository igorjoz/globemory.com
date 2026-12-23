import assert from 'node:assert/strict'
import { sql } from 'drizzle-orm'
import { connect } from '../server/db.js'
import { reversePlaces, searchPlaces } from '../server/catalog.js'

const cases = {
  CHE: {
    point: { latitude: 47.3744, longitude: 8.5481 },
    queries: [
      ['Zürich', /Zürich|Zurich/i, 'settlement'],
      ['Genewa', /Genève|Geneva/i, 'settlement'],
      ['Matterhorn', /Matterhorn|Cervin/i, 'mountain'],
      ['Kunsthaus Zürich', /Kunsthaus/i],
      ['Château de Chillon', /Chillon/i],
    ],
  },
  DEU: {
    point: { latitude: 52.51627, longitude: 13.3777 },
    queries: [
      ['Monachium', /München|Munich/i, 'settlement'],
      ['Berlin', /^Berlin$/i, 'settlement'],
      ['Brandenburger Tor', /Brandenburger Tor|Brandenburg Gate/i],
      ['Schloss Neuschwanstein', /Neuschwanstein/i],
      ['Zugspitze', /Zugspitze/i, 'mountain'],
    ],
  },
  GBR: {
    point: { latitude: 51.5195, longitude: -0.1269 },
    queries: [
      ['Londyn', /^London$/i, 'settlement'],
      ['British Museum', /British Museum/i],
      ['Edinburgh Castle', /Edinburgh Castle/i],
      ['Cardiff Castle', /Cardiff Castle|Castell Caerdydd/i],
      ['Titanic Belfast', /Titanic Belfast/i],
      ['Stonehenge', /Stonehenge/i],
    ],
  },
  USA: {
    point: { latitude: 40.68925, longitude: -74.0445 },
    queries: [
      ['Nowy Jork', /New York/i, 'settlement'],
      ['Statue of Liberty', /Statue of Liberty|Liberty Enlightening/i],
      ['Yellowstone National Park', /Yellowstone National Park/i],
      ['Alcatraz Island', /Alcatraz/i],
      ['Denali', /Denali|McKinley/i, 'mountain'],
      ['Pearl Harbor', /Pearl Harbor/i],
    ],
  },
  CZE: {
    point: { latitude: 50.08978, longitude: 14.40009 },
    queries: [
      ['Praga', /Prague|Praha/, 'settlement'],
      ['Český Krumlov', /Český Krumlov/, 'settlement'],
      ['Cesky Krumlov', /Český Krumlov/, 'settlement'],
      ['Karlův most', /Karlův most/],
      ['Most Karola', /Karlův most/],
      ['Charles Bridge', /Karlův most/],
      ['Narodni muzeum Praha', /Národní muzeum/, 'museum'],
      ['Staromestsky orloj', /Staroměstský orloj/],
      ['Prazsky hrad Praha', /Pražský hrad/],
      ['Krkonossky narodni park', /Krkonošský národní park/i, 'nationalPark'],
      ['Narodni park Sumava', /Národní park Šumava/, 'nationalPark'],
      ['Sněžka', /Sněžka/, 'mountain'],
    ],
  },
  SVK: {
    point: { latitude: 48.1421, longitude: 17.1 },
    queries: [
      ['Bratysława', /Bratislava/, 'settlement'],
      ['Košice', /Košice/, 'settlement'],
      ['Kosice', /Košice/, 'settlement'],
      ['Bratislavsky hrad', /^Bratislava Castle$/, 'historic'],
      ['Spissky hrad', /^Spiš Castle$/, 'historic'],
      ['Slovensky raj', /Slovenský raj/, 'nationalPark'],
      ['Strbske pleso', /^Štrbské pleso$/i, 'water'],
      ['Gerlachovský štít', /Gerlachovský štít/, 'mountain'],
    ],
  },
} as const
const code = process.argv[2] as keyof typeof cases
assert(Object.hasOwn(cases, code), 'Unknown regional catalog')
assert(process.env.DATABASE_URL)
const stage = process.argv.includes('--stage')
const url = new URL(process.env.DATABASE_URL)
url.searchParams.set("options", "-c max_parallel_workers_per_gather=0")
if (stage) url.searchParams.set('options', '-c max_parallel_workers_per_gather=0 -c search_path=regional_catalog,public')
const db = connect(url.toString())
try {
  if (stage) {
    const check = await db.execute(sql`SELECT code FROM regional_catalog.regional_release`)
    assert.equal(check.rows[0]?.code, code)
    const conflicts = await db.execute(sql`
      SELECT count(*)::int AS n FROM regional_catalog.place_sources r
      JOIN public.place_sources p USING(source) WHERE r.place_id<>p.place_id`)
    assert.equal(conflicts.rows[0].n, 0, 'Conflicting source identifiers')
    const missing = await db.execute(sql`
      SELECT count(*)::int AS n FROM public.places p WHERE country_code=${code} AND p.id>0
      AND NOT EXISTS (SELECT FROM regional_catalog.places r WHERE r.id=p.id)`)
    assert.equal(missing.rows[0].n, 0, 'Missing GeoNames IDs')
  }
  const { point, queries } = cases[code]
  const failed: string[] = []
  const bridgeIds = new Set<number>()
  for (const [q, expected, kind] of queries) {
    const rows = await searchPlaces(db, { q, lang: 'pl' })
    const matches = rows.filter(
      (r) => r.countryCode === code && expected.test(r.name) && (!kind || kind === r.kind),
    )
    console.log(
      q,
      matches.length,
      rows
        .slice(0, 3)
        .map((r) => r.name)
        .join(' | '),
    )
    if (['Karlův most', 'Most Karola', 'Charles Bridge'].includes(q)) {
      if (matches.length !== 1 || !matches[0]?.placeId) failed.push(q)
      else bridgeIds.add(matches[0].placeId)
    } else if (!matches.length) failed.push(q)
  }
  const [gps] = await reversePlaces(db, { points: [{ id: 'castle', ...point }] })
  console.log(
    'GPS',
    gps.matches.map((m) => m.name),
  )
  assert(gps.matches.some((m) => m.countryCode === code && m.kind !== 'settlement'))
  assert.deepEqual(failed, [])
  if (code === 'CZE') assert.equal(bridgeIds.size, 1)
} finally {
  await db.$client.end()
}
