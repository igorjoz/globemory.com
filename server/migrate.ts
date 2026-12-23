import { escapeLiteral } from 'pg'
import { connect, initialize } from './db.js'
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required')
const db = connect(process.env.DATABASE_URL)
try {
  await initialize(db)
  // The public API gets DML privileges only. The migration container holds the owner password.
  const password = process.env.RUNTIME_PASSWORD
  if (password) {
    await db.$client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'journal_api') THEN
          CREATE ROLE journal_api LOGIN;
        END IF;
      END $$;
      GRANT USAGE ON SCHEMA public TO journal_api;
      GRANT SELECT ON countries, places, place_names, place_sources, place_tokens, place_words TO journal_api;
      GRANT SELECT, INSERT, UPDATE, DELETE ON
        "user", account, session, verification, visited_countries, country_plans, trips, trip_stops, photos, photo_cleanup
        TO journal_api;
    `)
    await db.$client.query('ALTER ROLE journal_api PASSWORD ' + escapeLiteral(password))
  }
} finally {
  await db.$client.end()
}
