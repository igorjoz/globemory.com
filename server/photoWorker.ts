import { fork } from 'node:child_process'
import { mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { Database } from './db.js'

export const variants = ['originals', 'display', 'thumbnails'] as const
export function photoPath(root: string, key: string, variant: (typeof variants)[number]) {
  if (!/^[a-f0-9-]{36}$/.test(key)) throw Error('Invalid photo key')
  return join(root, variant, key + (variant === 'originals' ? '' : '.webp'))
}
type Rendered = { width: number; height: number; format: string }
function render(root: string, key: string) {
  return new Promise<Rendered | undefined>((resolve, reject) => {
    const dev = import.meta.url.endsWith('.ts')
    const child = fork(
      new URL(dev ? './renderPhoto.ts' : './renderPhoto.js', import.meta.url),
      variants.map((v) => photoPath(root, key, v)),
      {
        execArgv: dev ? ['--import', 'tsx'] : [],
        timeout: 90000,
        killSignal: 'SIGKILL',
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        env: { PATH: process.env.PATH },
      },
    )
    let result: Rendered | undefined
    child.once('message', (msg: Rendered) => {
      result = msg
    })
    child.once('error', reject)
    child.once('exit', (code) => resolve(code === 0 ? result : undefined))
  })
}

// A single API instance owns the volume. The DB holds both durable queues.
export function photoWorker(app: FastifyInstance, db: Database, root: string) {
  let active: Promise<void> | undefined
  let timer: NodeJS.Timeout
  let closed = false
  let recover = true
  async function drain() {
    if (recover) {
      await db.execute(sql`UPDATE photos SET status='pending' WHERE status='processing'`)
      recover = false
    }
    while (!closed) {
      const cleanup = await db.execute<{ object_key: string }>(
        sql`SELECT object_key FROM photo_cleanup ORDER BY queued_at LIMIT 20`,
      )
      for (const { object_key: key } of cleanup.rows) {
        try {
          await Promise.all(variants.map((v) => rm(photoPath(root, key, v), { force: true })))
          await db.execute(sql`DELETE FROM photo_cleanup WHERE object_key=${key}`)
        } catch {
          app.log.error('Photo cleanup failed')
          await db.execute(sql`UPDATE photo_cleanup SET queued_at=now() WHERE object_key=${key}`)
        }
      }
      const {
        rows: [job],
      } = await db.execute<{ object_key: string; trip_id: string }>(sql`
        UPDATE photos p SET status='processing' FROM trip_stops s
        WHERE p.stop_id=s.id AND p.id=(SELECT id FROM photos WHERE status='pending' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING p.object_key,s.trip_id`)
      if (!job) return
      const started = Date.now()
      const result = await render(root, job.object_key).catch(() => undefined)
      await db.transaction(async (tx) => {
        await tx.execute(sql`SELECT id FROM trips WHERE id=${job.trip_id} FOR UPDATE`)
        const changed =
          await tx.execute(sql`UPDATE photos SET status=${result ? 'ready' : 'failed'},error=${result ? null : 'DECODE_FAILED'},
          width=${result?.width ?? null},height=${result?.height ?? null},format=${result?.format ?? null}
          WHERE object_key=${job.object_key} RETURNING id`)
        if (changed.rowCount)
          await tx.execute(sql`UPDATE trips SET version=gen_random_uuid() WHERE id=${job.trip_id}`)
      })
      app.log.info({ duration: Date.now() - started, success: !!result }, 'Photo processed')
    }
  }
  function wake() {
    if (!closed && !active)
      active = drain()
        .catch(() => {
          recover = true
          app.log.error('Photo queue unavailable')
        })
        .finally(() => {
          active = undefined
        })
  }
  app.addHook('onReady', async () => {
    for (const dir of [...variants, 'staging'])
      await mkdir(join(root, dir), { recursive: true, mode: 0o700 })
    // No requests have started yet. A crash may leave staging files or an
    // original whose transaction never committed. Reconcile in one DB read.
    const keys = new Set(
      (await db.execute<{ object_key: string }>(sql`SELECT object_key FROM photos`)).rows.map(
        (r) => r.object_key,
      ),
    )
    for (const dir of ['staging', 'originals']) {
      for (const key of await readdir(join(root, dir))) {
        if (!/^[a-f0-9-]{36}$/.test(key)) continue
        if (dir === 'staging') await rm(join(root, dir, key), { force: true })
        else if (!keys.has(key))
          await db.execute(
            sql`INSERT INTO photo_cleanup(object_key) VALUES (${key}) ON CONFLICT DO NOTHING`,
          )
      }
    }
    timer = setInterval(wake, 2000)
    timer.unref()
    wake()
  })
  app.addHook('onClose', async () => {
    closed = true
    clearInterval(timer)
    await active
  })
  return wake
}
