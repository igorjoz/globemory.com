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
  const count = (value: string | undefined, fallback: number) =>
    z.coerce
      .number()
      .int()
      .positive()
      .parse(value ?? fallback)
  // Invite-only by default. Open registration accepts any address and needs
  // the limits below, which keep bots from exhausting the mailbox quota.
  const open = z.enum(['invite', 'open']).parse(env.REGISTRATION ?? 'invite') === 'open'
  const turnstileSite = env.TURNSTILE_SITE_KEY?.trim() || null
  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim() || null
  if (!turnstileSite !== !turnstileSecret)
    throw Error('Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, or neither')
  const smtp =
    testers.size || open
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
      .parse(env.PHOTO_LIMIT ?? 200),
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
        .parse(env.PHOTO_STORAGE_MIB ?? 400) *
      1024 *
      1024,
    // Below this much free disk space, sign-ups and photo uploads are refused.
    minFreeDisk: count(env.MIN_FREE_DISK_MIB, 8192) * 1024 * 1024,
    secure,
    testers,
    open,
    // The owner's address for new account notices. Empty turns them off.
    notify: env.NOTIFY_EMAIL?.trim() ? z.email().parse(env.NOTIFY_EMAIL.trim()) : null,
    turnstile: turnstileSite
      ? {
          site: turnstileSite,
          secret: turnstileSecret!,
          // Tests replace the Cloudflare call with a local check.
          verify: undefined as ((token: string, ip: string) => Promise<boolean>) | undefined,
        }
      : null,
    limits: {
      // Sign-ups per IP address in 24 hours, and across the service.
      signupsPerAddress: count(env.SIGNUPS_PER_IP_DAILY, 3),
      signupsPerDay: count(env.SIGNUPS_DAILY, 50),
      // Titan Free allows 50 messages an hour and 100 a day. Stay below it.
      mailPerHour: count(env.MAIL_HOURLY_LIMIT, 40),
      mailPerDay: count(env.MAIL_DAILY_LIMIT, 90),
      // Accounts never confirmed are deleted after this many days.
      unverifiedDays: count(env.UNVERIFIED_ACCOUNT_DAYS, 7),
    },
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
