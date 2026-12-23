import { connect } from './server/build/server/db.js'
import { searchPlaces, reversePlaces } from './server/build/server/catalog.js'
import assert from 'node:assert/strict'
const db = connect(process.env.DATABASE_URL)
try {
  assert.equal(process.env.CATALOG_C3, '1')
  for (const [area, code, predicate] of [
    ['GF', 'FRA', 'id between -486999999 and -486000001'],
    ['GP', 'FRA', 'id between -516999999 and -516000001'],
    ['MQ', 'FRA', 'id between -987999999 and -987000001'],
    ['BQ', 'NLD', 'id between -129999999 and -129000001'],
    ['CA', 'CAN', 'id between -1619999999 and -1617000001'],
    ['MX', 'MEX', 'id between -1619999999 and -1617000001'],
  ]) {
    const { rows } = await db.$client.query(
      `select id,name,latitude,longitude from places where country_code=$1 and ${predicate}
       and length(name) between 6 and 60 order by id limit 10`, [code])
    assert(rows.length, area)
    const gps = await reversePlaces(db, {points: rows.map(({id, latitude, longitude}) =>
      ({id:String(id), latitude, longitude}))})
    assert.equal(gps.length, rows.length)
    let matches = 0
    for (const t of rows) {
      const results = await searchPlaces(db, {q:t.name, country:code, lang:'pl'})
      if (results.some(r => r.placeId === t.id)) {
        matches++
      } else {
        const exact = await db.$client.query(
          'select n.place_id from place_names n join places p on p.id=n.place_id where n.term=lower($1) and p.country_code=$2',
          [t.name, code])
        const ids = new Set(exact.rows.map(r => r.place_id))
        assert(ids.has(t.id) && ids.size > 12 && results.length === 12)
        assert(results.every(r => ids.has(r.placeId)))
        console.log('tie', t.name, ids.size)
      }
    }
    const located = gps.filter(p => p.matches.some(m => m.countryCode === code && m.km < 0.001)).length
    console.log(area, rows.length, matches, located)
    assert(matches > 0 && located === rows.length, area)
  }
} finally {
  await db.$client.end()
}
