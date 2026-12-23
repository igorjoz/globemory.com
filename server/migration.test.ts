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

it.each(['master', 'catalog-first'])(
  'moves Åland references to Finland once for the %s migration history',
  async (history) => {
    const db = connect(testConfig().url)
    const client = await db.$client.connect()
    try {
      await client.query('BEGIN')
      await client.query(`
        CREATE TEMP TABLE countries (code text PRIMARY KEY);
        INSERT INTO countries VALUES ('FIN'), ('ALD'), ('SWE');
        CREATE TEMP TABLE visited_countries (
          user_id text, country_code text REFERENCES countries, year integer,
          years integer[] NOT NULL DEFAULT '{}', version uuid NOT NULL DEFAULT gen_random_uuid(),
          PRIMARY KEY (user_id,country_code)
        );
        INSERT INTO visited_countries (user_id,country_code,year,years) VALUES
          ('both','FIN',2020,'{2018,2020}'), ('both','ALD',2022,'{2020,2022}'),
          ('undated','FIN',2021,'{2021}'), ('undated','ALD',NULL,'{}'),
          ('only','ALD',2019,'{2019}'), ('other','SWE',2017,'{2017}');
        CREATE TEMP TABLE country_plans (
          user_id text, country_code text REFERENCES countries, note text NOT NULL DEFAULT '',
          completed_at timestamptz, version uuid NOT NULL DEFAULT gen_random_uuid(),
          PRIMARY KEY (user_id,country_code)
        );
        INSERT INTO country_plans (user_id,country_code,note,completed_at) VALUES
          ('active','FIN','Sauna','2024-01-01Z'), ('active','ALD','Ferry',NULL),
          ('done','FIN','','2024-01-01Z'), ('done','ALD','Cycling','2025-01-01Z'),
          ('only','ALD','Mariehamn','2023-01-01Z');
        CREATE TEMP TABLE trips (id integer PRIMARY KEY, version uuid NOT NULL DEFAULT gen_random_uuid());
        INSERT INTO trips VALUES (1), (2);
        CREATE TEMP TABLE trip_stops (
          trip_id integer REFERENCES trips, name text, country_code text REFERENCES countries
        );
        INSERT INTO trip_stops VALUES (1,'Mariehamn','ALD'), (1,'Turku','FIN'), (2,'Stockholm','SWE');
        CREATE TEMP TABLE places (name text, country_code text REFERENCES countries);
        INSERT INTO places VALUES ('Mariehamn','ALD'), ('Stockholm','SWE');
      `)
      const versions = async () =>
        (await client.query('SELECT version FROM trips ORDER BY id')).rows.map((row) => row.version)
      const before = await versions()
      if (history === 'master') {
        await client.query(await readFile('server/migrations/0008_aland_to_finland.sql', 'utf8'))
      }
      await client.query(await readFile('server/migrations/0011_reconcile_aland.sql', 'utf8'))
      const rows = async (query: string) => (await client.query(query)).rows
      expect(
        await rows('SELECT user_id, country_code, year, years FROM visited_countries ORDER BY 1'),
      ).toEqual([
        { user_id: 'both', country_code: 'FIN', year: 2022, years: [2018, 2020, 2022] },
        { user_id: 'only', country_code: 'FIN', year: 2019, years: [2019] },
        { user_id: 'other', country_code: 'SWE', year: 2017, years: [2017] },
        { user_id: 'undated', country_code: 'FIN', year: 2021, years: [2021] },
      ])
      expect(
        await rows('SELECT user_id, country_code, note, completed_at FROM country_plans ORDER BY 1'),
      ).toEqual([
        { user_id: 'active', country_code: 'FIN', note: 'Sauna\n\nFerry', completed_at: null },
        {
          user_id: 'done',
          country_code: 'FIN',
          note: 'Cycling',
          completed_at: new Date('2025-01-01Z'),
        },
        {
          user_id: 'only',
          country_code: 'FIN',
          note: 'Mariehamn',
          completed_at: new Date('2023-01-01Z'),
        },
      ])
      expect(await rows('SELECT * FROM trip_stops ORDER BY name')).toEqual([
        { trip_id: 1, name: 'Mariehamn', country_code: 'FIN' },
        { trip_id: 2, name: 'Stockholm', country_code: 'SWE' },
        { trip_id: 1, name: 'Turku', country_code: 'FIN' },
      ])
      const after = await versions()
      expect(after[0]).not.toBe(before[0])
      expect(after[1]).toBe(before[1])
      expect(await rows('SELECT * FROM places ORDER BY name')).toEqual([
        { name: 'Mariehamn', country_code: 'FIN' },
        { name: 'Stockholm', country_code: 'SWE' },
      ])
      expect(await rows('SELECT code FROM countries ORDER BY code')).toEqual([
        { code: 'FIN' },
        { code: 'SWE' },
      ])
    } finally {
      await client.query('ROLLBACK')
      client.release()
      await db.$client.end()
    }
  },
)

it('retains GeoNames identities, manual coordinates and existing aliases during the catalog migration', async () => {
  const db = connect(testConfig().url)
  const client = await db.$client.connect()
  try {
    await client.query('BEGIN')
    await client.query(`
      CREATE SCHEMA migration_catalog;
      SET LOCAL search_path TO migration_catalog, public;
      CREATE TABLE places(id integer primary key);
      CREATE TABLE place_names(term text,place_id integer);
      CREATE TABLE trip_stops(geoname_id integer,name text,longitude double precision,latitude double precision);
      INSERT INTO places VALUES(42);
      INSERT INTO place_names VALUES('parque del este',42);
      INSERT INTO trip_stops VALUES(42,'Original',-66.8,10.4),(NULL,'Private',1,2);
    `)
    for (const migration of ['0009_place_catalog', '0010_alias_index']) {
      await client.query(await readFile('server/migrations/' + migration + '.sql', 'utf8'))
    }
    expect((await client.query('SELECT * FROM trip_stops ORDER BY name')).rows).toEqual([
      { geoname_id: 42, place_id: 42, name: 'Original', longitude: -66.8, latitude: 10.4 },
      { geoname_id: null, place_id: null, name: 'Private', longitude: 1, latitude: 2 },
    ])
    expect((await client.query('SELECT * FROM place_sources')).rows).toEqual([
      { source: 'gn:42', place_id: 42 },
    ])
    expect(
      (await client.query("SELECT place_id FROM place_tokens WHERE token='este'")).rows,
    ).toEqual([{ place_id: 42 }])
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await db.$client.end()
  }
})

it('switches catalog tables and rolls back together without touching the journal', async () => {
  const db = connect(testConfig().url)
  const client = await db.$client.connect()
  try {
    await client.query('BEGIN')
    // Keep the entire rehearsal in isolated schemas and roll it back at the end.
    await client.query(`
      CREATE SCHEMA release_test;
      CREATE SCHEMA stage_test;
      CREATE TABLE stage_test.global_release(built_at timestamptz);
      CREATE TABLE stage_test.places(id int,name text,country_code text);
      INSERT INTO stage_test.places VALUES(3647119,'Canaima','VEN'),(3173435,'Milan','ITA');
      INSERT INTO stage_test.places SELECT i,'sample',i::text FROM generate_series(1,200) i;
      CREATE TABLE stage_test.place_sources(source text);
      INSERT INTO stage_test.place_sources SELECT 'osm:n:'||i FROM generate_series(1,100000) i;
      CREATE TABLE stage_test.place_names(term text);
      CREATE TABLE stage_test.place_tokens(token text);
      CREATE TABLE stage_test.place_words(word text);
    `)
    const tables = ['places', 'place_sources', 'place_names', 'place_tokens', 'place_words']
    for (const table of tables)
      await client.query('CREATE TABLE release_test.' + table + '(old int)')
    for (const operation of ['publish', 'rollback']) {
      const script = await readFile('scripts/' + operation + '-places.sql', 'utf8')
      await client.query(
        script
          .replace('BEGIN;', '')
          .replace('COMMIT;', '')
          .replaceAll('public.', 'release_test.')
          .replaceAll('SCHEMA public', 'SCHEMA release_test')
          .replaceAll('previous_catalog', 'previous_test')
          .replaceAll('incoming_catalog', 'stage_test'),
      )
      const { rows } = await client.query(
        "SELECT table_name FROM information_schema.columns WHERE table_schema='release_test' AND column_name='old'",
      )
      expect(rows).toHaveLength(operation === 'publish' ? 0 : tables.length)
    }
  } finally {
    await client.query('ROLLBACK')
    client.release()
    await db.$client.end()
  }
})
