# Serving Globemory

Caddy serves the SPA from `/var/www/globemory/current`. The main Caddyfile imports `/etc/caddy/globemory.caddy`. Only `/api/*` goes to Fastify on 127.0.0.1:3100. PostgreSQL uses the internal Compose network and the persistent `globemory_data` volume. The public domain hosts closed testing.

Known routes are listed twice in [globemory.caddy](globemory.caddy), in `@routes` and `@entry`. Add new application routes to both and to `scripts/verify-release.mjs`. Any other address without a file extension returns the app with status 404, which shows its own page. Missing files keep an empty 404. This needs Caddy 2.8 or newer.

## Private configuration

Keep both files in `/etc/globemory` with mode 0600 and access for the deploy user. Never put them in the web root, a Docker build context or Git. Use separate random values from `openssl rand -hex 32` for `POSTGRES_PASSWORD`, `RUNTIME_PASSWORD` and `BETTER_AUTH_SECRET` in `api.env`. Keep them stable between releases. Set `RELEASE` to a unique image tag per release and record the previous tag.

In `mail.env` use one raw, unquoted value per line. Leave `TESTER_EMAILS` empty to keep access closed.

```dotenv
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
TESTER_EMAILS=
```

Set the host, TLS port (465 for implicit TLS, 587 for STARTTLS), login, password, verified sender address and comma-separated individual tester addresses. Check the sender domain's SPF and DKIM settings against the SMTP provider's requirements. Preserve existing DNS mail routing. Only listed recipients receive account mail.

Run the following commands at the repository root. To activate or change the list on an existing installation, run the SMTP check and recreate the API. A successful connection check does not send mail. Verify delivery through registration and recovery on an invited account.

```sh
globemory_compose() {
  docker compose --env-file /etc/globemory/api.env -f deploy/compose.yaml "$@"
}
globemory_compose run --rm --no-deps api node server/build/server/check-mail.js
globemory_compose up -d --wait --force-recreate --no-deps api
```

## Release

1. Run `npm ci`, `npm run db:start` and `npm run check`. See the [development guide](../README.md) for Chromium setup. Keep the tested `dist`.
2. Define the shell function above. Build the image, start PostgreSQL, apply reviewed migrations with the owner account and then start the API with the restricted runtime role. The initial migration creates the schema. Back up the database before subsequent migrations.

```sh
globemory_compose build api
globemory_compose up -d --wait db
globemory_compose run --rm migrate
globemory_compose up -d --wait api
curl --fail http://127.0.0.1:3100/api/health
```

3. Record the current symlink target. Create a fresh UTC timestamp directory under `/var/www/globemory/releases`. Copy the contents of `dist` and `ASSET_CREDITS.md` there. Retain the previous hashed chunks under `assets` so open tabs can load deferred modules.
4. Back up the installed site snippet and install [globemory.caddy](globemory.caddy). Run `sudo -u caddy caddy validate --config /etc/caddy/Caddyfile` before `sudo systemctl reload caddy`. Restore the backup if validation or reload fails.
5. Create a temporary symlink beside `current` pointing to the release. Replace `current` atomically using `mv -Tf`. Leave the old release in place.
6. Run `node scripts/verify-release.mjs` to check HTTPS assets, SPA routes, redirects, API health and private endpoints without credentials. Verify the demo, sign-in screen and closed registration. With mail enabled, use the [two-device test](../ARCHITECTURE.md#two-device-check).
7. Monitor `globemory_compose ps` and `globemory_compose logs --tail 100 api` for health, request failures and SMTP errors. Keep request bodies, token URLs and cookies out of logs.

### Stage 3 migration

Before applying `0001_country_years`, save a custom-format pg_dump of the production database outside the web root with mode 0600. Validate it with pg_restore --list. The migration retains the scalar year, backfills the arrays and gives each row a version. Pause journal writes from the old API during migration. Start the new API before switching the frontend. Verify the three authenticated collections return 401 without a session and follow the two-device check above.

For a frontend regression, switch the symlink back and keep the new API and database running. The old server writes only the scalar year and cannot safely accept writes against a database with multi-year marks. If API recovery is needed, stop writes and deploy a compatible fix. Keep all years and the backup until recovery is verified.

### Stage 4 migration and gazetteer

On a new installation or upgrade to stage 4, run the following steps between the migration and starting the new API in release step 2. Prepare the extract in advance using Python 3 and `npm run places:prepare`. The script caches the three GeoNames source files in `.cache/places`. Move the cache aside to fetch a new snapshot. Never serve this directory.

Back up the existing database before migration and validate the archive using `pg_restore --list`. Apply `0003_journeys` with the owner role. It preserves the IDs and order of existing stops. It adds per-trip versions and nullable GeoNames IDs, creates the plan and search tables and grants the runtime role read access to the catalog. Run the import only for initial setup or a deliberate catalog refresh. It replaces the two catalog tables in a transaction and can briefly block searches.

```sh
globemory_compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory < .cache/places/import.sql
globemory_compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory <<'SQL'
SET ROLE journal_api;
SELECT count(*) FROM places;
SELECT count(*) FROM place_names;
SELECT p.name, p.country_code FROM places p JOIN place_names n ON p.id = n.place_id
WHERE p.country_code = 'ITA' AND n.term IN ('mediolan', 'como', 'bellagio');
SQL
```

Check for Milan, Como and Bellagio before switching the frontend. The test suite seeds its own offline catalog. After publication check the unauthenticated endpoints with the release script, then follow the [journey check](../ARCHITECTURE.md#two-device-journey-check). For frontend rollback retain the stage 4 API and data. The previous API cannot enforce versions or complete plans during journal writes.

## Rollback

Switch `current` back to the recorded release. Restore the saved Caddy snippet, validate and reload. For a schema-compatible previous API release, restore the previous `RELEASE` value and run `globemory_compose up -d --wait --no-build api`. For the initial static release, stop the API after restoring Caddy. Keep PostgreSQL and its volume intact. Confirm direct links and demo access over HTTPS.

## Topographic atlas

Deploy the API and its writable `terrain` volume before the new frontend. No database changes are needed. The API needs HTTPS access to `s3.amazonaws.com/elevation-tiles-prod/terrarium/` for misses only. Keep the 5 GiB tile cache on persistent storage with additional space for filesystem overhead. Use one API process per cache directory. Use a disposable cache separate from backups of the journal.

Verify that `GET /api/v1/terrain/8/143/88.png` returns a 256 px PNG with 30-day public caching. The public route accepts XYZ levels 4–11, limits requests to 600 per minute per IP, runs up to 12 concurrent downloads and coalesces identical requests. Secure deployments log minute totals under `Terrain cache`. Monitor failed requests, average duration (elapsedMs / requests), hits and cacheBytes. No user credentials go upstream.

Keep HTTP byte ranges enabled for `/geo/topography-v2.pmtiles`. A request with `Range: bytes=0-16383` should return 206 and exactly 16384 bytes. Check the Tatras and Como on a phone and desktop, including a marked country, dark mode and a saved journey. Target 30 FPS on mobile and 50 FPS on desktop while panning. For rollback rebuild with `VITE_TOPOGRAPHY=false` or switch the frontend symlink back.

## Private journey photos

Run migration `0004_photos` before starting the new API and publish the frontend last. The API runs one sequential decoder and one durable cleanup queue on a single writable Docker volume `globemory_photos` at `/app/photos`. Keep it outside Caddy and separate from the disposable terrain cache. Use one API instance per volume. The decoder needs no network. Run the following smoke test from the project root after building the release.

```sh
docker run --rm --network none --read-only --tmpfs /tmp \
  -v "$PWD/server/test/sample.heic:/sample.heic:ro" \
  "globemory-api:$RELEASE" node server/build/server/renderPhoto.js \
  /sample.heic /tmp/display.webp /tmp/thumbnail.webp
```

Check available memory with a full-size phone picture and check disk capacity before enabling testers. Allow for up to 2 GiB of originals per account plus WebP versions, in-flight writes, terrain and database growth. The API reads `PHOTO_LIMIT` (500 per account), `TRIP_PHOTO_LIMIT` (100), and `PHOTO_STORAGE_MIB` (2048) from its environment. Restrict the tester list to fit available resources. Monitor free space, API error rates, processing times and queue age.

```sql
SELECT status, count(*), min(created_at) FROM photos GROUP BY status;
SELECT count(*), min(queued_at) FROM photo_cleanup;
```

For a consistent backup, stop writes by stopping the API, back up PostgreSQL and the whole photos volume together, then restart the API. Encrypt both backups and restrict their access. Originals can contain GPS data. Restore a matching pair in isolation, verify the owner can view thumbnails and full-size images, and verify another account gets 404. Recovery of interrupted jobs runs at API startup.

During rollback restore the previous frontend first. Keep the current schema, volume and cleanup records intact. If reverting the API too, suspend journey edits until photo processing is available again. Never remove the photos volume during rollback.

On test accounts, select multiple images on iOS Safari and Android Chrome, interrupt one request, retry it, and verify a single copy on desktop. Check cover changes, the no-WebGL list, account switching and deletion. Record time from login to the first saved journey with a viewable picture. Use a two-minute target.

### Gallery import (stage 5.1)

Follow the release procedure above. Back up PostgreSQL and validate the archive with `pg_restore --list`. Apply `0006_nearby_places` before starting the updated API. It adds a PostgreSQL GiST index over the existing GeoNames points. No catalog reload or photo conversion is required. Check that the catalog contains the Milan, Como and Bellagio entries. A rollback can keep the index while restoring the previous API image and frontend symlink.

Both `POST /api/v1/places/reverse` and `POST /api/v1/photos/check-duplicates` require a session and same-origin requests. Keep coordinates, digests and request bodies out of logs. Serve the app over HTTPS for Web Crypto. The browser reads up to 200 files per selection, sends coordinates in batches of 100 and checks account usage before saving. Existing photo quotas still apply. Unsaved selections live in the current tab only.

Verify a dated GPS selection, adding a new stop to an existing trip, duplicate suppression and manual placement on a tester account. Confirm that cancelling before save creates no trips or uploads. Monitor API errors, catalog query latency, available storage and the photo queue during rollout.

## Stage 5.3

No database migration is needed. Take a consistent encrypted database and photos backup as described above. Deploy the API first. PUT requests must list exactly the intentionally deleted stop IDs in `removedStopIds`. Omission means no removals. A mismatch returns HTTP 409 with `STOP_REMOVAL_NOT_CONFIRMED` and rolls back the edit. Older tabs must reload to delete a stop. Keep this API protection in place for a frontend rollback.

## Mobile atlas and street tiles

The private atlas reads `/api/v1/map/config` on mount. Both features default to enabled. To turn off either one persistently, set `MOBILE_ATLAS=false` or `STREET_MAP=false` in /etc/globemory/api.env and recreate only the API. Remove the override and repeat to enable it again.

```sh
docker compose --env-file /etc/globemory/api.env -f deploy/compose.yaml up -d --wait --no-deps --no-build api
curl -fsS https://globemory.com/api/v1/map/config
```

Reload the atlas to pick up the flags. Disabling street tiles also removes the API tile route. This release needs no schema migration. For a full rollback restore the previous RELEASE and static symlink recorded in /var/www/globemory/previous-mobile-20261219-54a and recreate the API as above.

The server fetches OpenFreeMap vector tiles at zoom levels 6–14. The provider sees the requested area and server IP. Client cookies and IP headers stay at Globemory. The API caches eligible tiles under /app/terrain/streets for up to 24 hours with a 2 GiB budget. Test the proxy with `curl -fsS -o /dev/null https://globemory.com/api/v1/map/tiles/11/1130/654.pbf`. On upstream errors the local base map remains available.

## Åland as part of Finland

Migration `0008_aland_to_finland` moves visits, plans, journey stops and catalog places from `ALD` to `FIN` and removes `ALD` from the catalog. It merges visit years, joins both plan notes and keeps a merged plan active if either plan was active. Journeys with a stop in Åland get a new version, so a tab opened earlier must reload before saving. The change cannot be reversed from the data alone. Back up the database and validate the archive with `pg_restore --list` first.

Follow the release procedure above and switch the frontend right after the migration. Until then the previous frontend still offers Åland, and marking it returns 400. Copy `geo/topography-v1.pmtiles` from the previous release into the new one for a day so open tabs keep their detailed map. The globe and coordinate picker request versioned country and coast URLs to bypass the previous one-hour cache. Bump the version in `src/globe/boundaryUrls.ts` when changing the territory grouping again. Plan notes now allow 12,000 characters, including room to edit two merged 5,000-character notes.

No place import is required. Before any later import run `npm run places:prepare` again. An import file prepared before this release still contains `ALD`, so the database rejects it and keeps the current catalog.

```sql
SELECT count(*) FROM countries; -- 239
SELECT count(*) FROM countries WHERE code = 'ALD'; -- 0
SELECT name, country_code FROM places WHERE id = 3041732; -- Mariehamn, FIN
```

For rollback restore the previous frontend and API image, but do not run the previous image's `migrate` command. It would add `ALD` back to the catalog. To restore separate Åland visits use the backup.

### Regional atlas labels

Serve `/geo/settlements-v1.pmtiles` with the same HTTP byte range support as the topography archive. The built file ships with the frontend. To refresh it, save the [GeoNames cities500 extract](https://download.geonames.org/export/dump/cities500.zip) as `.cache/places/cities500.zip`, install the project Node dependencies and run `python3 scripts/build-settlements.py` with Python pmtiles 3.8.2. Bump the archive version in the script and client when publishing a new dataset. Check the lower Vistula valley at zooms 7–10 in Atlas mode.
