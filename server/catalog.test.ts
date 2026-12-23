import { PgDialect } from 'drizzle-orm/pg-core'
import type { SQL } from 'drizzle-orm'
import { expect, it } from 'vitest'
import type { Database } from './db.js'
import { searchPlaces, reversePlaces } from './catalog.js'

function reader() {
  const dialect = new PgDialect()
  const calls: string[] = []
  const configs: unknown[] = []
  let version = '1:1:/100'
  let fail = false
  const execute = async (statement: SQL) => {
    const { sql, params } = dialect.sqlToQuery(statement)
    if (sql.includes('pg_current_snapshot')) return { rows: [{ version }] }
    if (sql.includes('WITH transposed')) {
      calls.push('lookup')
      if (fail) throw new Error('test failure')
      return { rows: [{ input: 'milna', word: 'milan', weight: 2 }] }
    }
    if (sql.includes('AS c(input text')) {
      calls.push('rank')
      expect(params).toContain('[{"input":"milna","word":"milan","weight":2}]')
    }
    if (sql.includes('SET LOCAL jit')) calls.push('local')
    if (sql.includes('local_hits')) calls.push('gps')
    return { rows: [] }
  }
  const db = {
    execute,
    transaction: async (run: (tx: unknown) => unknown, config: unknown) => {
      configs.push(config)
      return run({ execute })
    },
  } as unknown as Database
  return {
    db,
    calls,
    configs,
    advance() {
      version = '2:2:/100'
    },
    failOnce() {
      fail = true
    },
    recover() {
      fail = false
    },
  }
}

it('shares only dictionary corrections within one snapshot, reranking every request', async () => {
  const a = reader(),
    b = reader()
  const find = (db: Database, lang = 'pl') => searchPlaces(db, { q: 'Milna', lang }, true)
  await Promise.all([find(a.db), find(a.db, 'en')])
  expect(a.calls).toEqual(['lookup', 'rank', 'rank'])
  expect(a.configs[0]).toEqual({ isolationLevel: 'repeatable read', accessMode: 'read only' })
  a.advance()
  await find(a.db)
  await find(b.db)
  expect(a.calls.slice(3)).toEqual(['lookup', 'rank'])
  expect(b.calls).toEqual(['lookup', 'rank'])
})
it('evicts rejected dictionary lookups', async () => {
  const a = reader()
  a.failOnce()
  await expect(searchPlaces(a.db, { q: 'milna' }, true)).rejects.toThrow('test failure')
  a.recover()
  await searchPlaces(a.db, { q: 'milna' }, true)
  expect(a.calls).toEqual(['lookup', 'lookup', 'rank'])
})
it('scopes GPS planner settings to the compact read transaction', async () => {
  const a = reader()
  const req = { points: [{ id: 'p', latitude: 0, longitude: 180 }] }
  await reversePlaces(a.db, req, true)
  await reversePlaces(a.db, req, false)
  expect(a.configs).toEqual([{ accessMode: 'read only' }])
  expect(a.calls).toEqual(['local', 'gps', 'gps'])
})
