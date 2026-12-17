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
