import { readFile } from 'node:fs/promises'
import { it, expect } from 'vitest'
import { connect } from './db.js'
import { testConfig } from './test/setup.js'

it('upgrades existing dated and undated marks without altering their owners', async () => {
  const db = connect(testConfig().url)
  const client = await db.$client.connect()
  try {
    await client.query('BEGIN')
    await client.query(`CREATE TEMP TABLE visited_countries
      (user_id text, country_code text, year integer, PRIMARY KEY (user_id,country_code));
      INSERT INTO visited_countries VALUES ('a','ITA',2020),('b','ITA',NULL)`)
    await client.query(await readFile('server/migrations/0001_country_years.sql', 'utf8'))
    const { rows } = await client.query('SELECT * FROM visited_countries ORDER BY user_id')
    expect(rows).toMatchObject([
      { user_id: 'a', years: [2020], year: 2020 },
      { user_id: 'b', years: [], year: null },
    ])
    expect(rows[0].version).toBeTruthy()
    expect(rows[0].version).not.toEqual(rows[1].version)
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await db.$client.end()
  }
})

it('merges regional visits per owner and keeps trip stops', async () => {
  const db = connect(testConfig().url)
  const client = await db.$client.connect()
  try {
    await client.query('BEGIN')
    await client.query(`
      CREATE TEMP TABLE countries (code text PRIMARY KEY);
      INSERT INTO countries VALUES ('CYP'), ('CYN'), ('SOM'), ('SOL');
      CREATE TEMP TABLE visited_countries (
        user_id text, country_code text REFERENCES countries, year integer,
        years integer[] NOT NULL, version uuid DEFAULT gen_random_uuid(),
        PRIMARY KEY (user_id,country_code)
      );
      INSERT INTO visited_countries (user_id,country_code,year,years) VALUES
        ('a','CYP',2020,'{2018,2020}'), ('a','CYN',2022,'{2020,2022}'),
        ('b','CYN',NULL,'{}'), ('a','SOL',2019,'{2019}');
      CREATE TEMP TABLE trip_stops (country_code text REFERENCES countries);
      INSERT INTO trip_stops VALUES ('CYN'), ('SOL');
    `)
    const before = await client.query(
      "SELECT version FROM visited_countries WHERE country_code='CYP'",
    )
    await client.query(await readFile('server/migrations/0002_country_boundaries.sql', 'utf8'))
    const { rows } = await client.query(
      'SELECT * FROM visited_countries ORDER BY user_id,country_code',
    )
    expect(rows).toMatchObject([
      { user_id: 'a', country_code: 'CYP', years: [2018, 2020, 2022], year: 2022 },
      { user_id: 'a', country_code: 'SOM', years: [2019], year: 2019 },
      { user_id: 'b', country_code: 'CYP', years: [], year: null },
    ])
    expect(rows[0].version).not.toEqual(before.rows[0].version)
    expect((await client.query('SELECT * FROM trip_stops ORDER BY country_code')).rows).toEqual([
      { country_code: 'CYP' },
      { country_code: 'SOM' },
    ])
    expect((await client.query('SELECT code FROM countries ORDER BY code')).rows).toEqual([
      { code: 'CYP' },
      { code: 'SOM' },
    ])
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await db.$client.end()
  }
})

it('upgrades a populated journal without replacing existing trips or their stops', async () => {
  const db = connect(testConfig().url)
  const client = await db.$client.connect()
  try {
    await client.query('BEGIN')
    await client.query(`
      CREATE SCHEMA migration_journeys;
      SET LOCAL search_path TO migration_journeys;
      CREATE TABLE countries (code text PRIMARY KEY);
      CREATE TABLE "user" (id text PRIMARY KEY);
      CREATE TABLE trips (id uuid PRIMARY KEY, user_id text, title text);
      CREATE TABLE trip_stops (trip_id uuid, ordinal integer, longitude double precision, latitude double precision, note text);
      INSERT INTO trips VALUES (gen_random_uuid(),'a','Original');
      INSERT INTO trip_stops SELECT id, 0, 9.08, 45.81, 'Ferry' FROM trips;
    `)
    const migration = await readFile('server/migrations/0003_journeys.sql', 'utf8')
    await client.query(migration.replaceAll('"public".', '"migration_journeys".'))
    const { rows } = await client.query(
      'SELECT * FROM trips JOIN trip_stops ON trips.id=trip_stops.trip_id',
    )
    expect(rows).toMatchObject([
      {
        user_id: 'a',
        title: 'Original',
        ordinal: 0,
        longitude: 9.08,
        latitude: 45.81,
        note: 'Ferry',
        geoname_id: null,
        request_key: null,
      },
    ])
    expect(rows[0].version).toBeTruthy()
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await db.$client.end()
  }
})
