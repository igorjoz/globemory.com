import pg from 'pg'
import { statfsSync, mkdirSync, appendFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
export const dir = process.env.C3_TEST
  ? '.cache/places/c3'
  : process.env.PLUS_LAB
    ? '.cache/places/plus'
    : '.cache/places/lab'
mkdirSync(dir, { recursive: true })
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.port === '15432' && url.pathname === '/globemory_dev')
export const variant = process.argv[2]
assert(['ref', 'a', 'b', 'c', 'd', 'live', 've', 'plus', 'direct', 'fast', 'deployed'].includes(variant))
export const ve = process.argv.includes('--ve')
export const schema = variant === 'live' || variant === 'deployed' ? 'public' : (ve ? 'lab_ve_' : 'lab_') + variant
export const pool = new pg.Pool({
  connectionString: url.href,
  max: 5,
  options:
    '-c search_path=' + schema + ',public -c statement_timeout=180000 -c temp_file_limit=1048576',
})
export const query = async (sql, params) => (await pool.query(sql, params)).rows
export const tables = ['places', 'place_names', 'place_sources', 'place_tokens', 'place_words']
export async function sizes() {
  return query(
    `select relname,pg_total_relation_size(oid)::int bytes,pg_indexes_size(oid)::int indexes from pg_class where relnamespace=$1::regnamespace and relkind='r' order by 1`,
    [schema],
  )
}
function space() {
  const s = statfsSync(dir)
  return s.bavail * s.bsize
}
function stats() {
  const data = execFileSync(
    'docker',
    [
      'exec',
      'globemory-local-db-1',
      'sh',
      '-c',
      'cat /sys/fs/cgroup/cpu.stat /sys/fs/cgroup/memory.stat',
    ],
    { encoding: 'utf8' },
  )
  const get = (k) => Number(data.match(new RegExp('^' + k + ' (\\d+)', 'm'))[1])
  return { cpu: get('usage_usec'), ram: get('anon'), free: space() }
}
async function counters() {
  return (
    await query(
      "select pg_current_wal_insert_lsn()-'0/0'::pg_lsn wal,temp_bytes from pg_stat_database where datname=current_database()",
    )
  )[0]
}
export async function measure(phase, fn) {
  const before = await counters(),
    base = stats()
  assert(base.free > 10 * 2 ** 30)
  let peak = base.ram,
    min = base.free
  const sample = () => {
    const v = stats()
    peak = Math.max(v.ram, peak)
    min = Math.min(v.free, min)
    if (min < 9 * 2 ** 30) process.exit(2)
    return v
  }
  const timer = setInterval(sample, 3000)
  try {
    const start = performance.now()
    await fn()
    const seconds = (performance.now() - start) / 1000
    const end = sample(),
      after = await counters()
    const row = {
      variant,
      phase,
      seconds,
      cpuSeconds: (end.cpu - base.cpu) / 1e6,
      peakAnon: peak,
      diskDelta: base.free - min,
      freeMin: min,
      wal: after.wal - before.wal,
      temp: after.temp_bytes - before.temp_bytes,
    }
    console.log(row)
    appendFileSync(dir + '/metrics.jsonl', JSON.stringify(row) + '\n')
  } finally {
    clearInterval(timer)
  }
}
