import { z } from 'zod'
export function configuration(env: NodeJS.ProcessEnv) {
  const origin = z.url().parse(env.APP_ORIGIN)
  const secure = origin.startsWith('https://')
  if (new URL(origin).origin !== origin || (!secure && !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)))
    throw Error('Invalid APP_ORIGIN')
  const testers = new Set(
    (env.TESTER_EMAILS ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .map((s) => z.email().parse(s)),
  )
  const required = z.string().trim().min(1)
  const smtp = testers.size
    ? {
        host: required.parse(env.SMTP_HOST),
        port: z.coerce.number().int().positive().parse(env.SMTP_PORT),
        from: z.email().parse(env.SMTP_FROM),
        auth: secure
          ? { user: required.parse(env.SMTP_USER), pass: required.parse(env.SMTP_PASS) }
          : undefined,
      }
    : null
  return {
    origin,
    photoRoot: env.PHOTO_ROOT ?? '.cache/photos',
    photoLimit: z.coerce
      .number()
      .int()
      .positive()
      .parse(env.PHOTO_LIMIT ?? 500),
    tripLimit: z.coerce
      .number()
      .int()
      .positive()
      .parse(env.TRIP_PHOTO_LIMIT ?? 100),
    storageLimit:
      z.coerce
        .number()
        .int()
        .positive()
        .parse(env.PHOTO_STORAGE_MIB ?? 2048) *
      1024 *
      1024,
    secure,
    testers,
    smtp,
    secret: z.string().min(32).parse(env.BETTER_AUTH_SECRET),
    url: required.parse(env.DATABASE_URL),
    port: z.coerce
      .number()
      .int()
      .positive()
      .parse(env.PORT ?? 3100),
  }
}
export type Config = ReturnType<typeof configuration>
