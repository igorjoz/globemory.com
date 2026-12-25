# Serving Globemory

Caddy serves the SPA from `/var/www/globemory/current`. The main Caddyfile imports `/etc/caddy/globemory.caddy`. Only `/api/*` goes to Fastify on 127.0.0.1:3100. PostgreSQL uses the internal Compose network and the persistent `globemory_data` volume. The public domain accepts open registration.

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

### New account notices

Set `NOTIFY_EMAIL` in `mail.env` to one address to receive a short message whenever an account is created, before its address is confirmed. The message gives the total number of accounts and leaves out the new user's address. Leave it empty to turn notices off. Notices count towards the mail limits below and stop at half of them, so account links still go out.

### Open registration

Registration stays invite-only unless `REGISTRATION=open` is set in `mail.env`. Open registration accepts any address and still requires SMTP. Before enabling it, create a Cloudflare Turnstile widget for globemory.com and set both keys. Without them the form has no bot check. Each sign-up also has to accept the terms.

```dotenv
REGISTRATION=open
TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
SIGNUPS_PER_IP_DAILY=3
SIGNUPS_DAILY=50
MAIL_HOURLY_LIMIT=40
MAIL_DAILY_LIMIT=90
UNVERIFIED_ACCOUNT_DAYS=7
```

The numbers are the defaults. The API counts successful sign-ups per IP address over 24 hours and all accounts created in the last day. It pauses registration when either limit or the daily mail limit is reached and returns `SIGNUP_LIMIT` or `SIGNUP_PAUSED`. The mail limits default below Titan Free (50 messages an hour, 100 a day to external addresses). Raise them only to match the mailbox plan. Verification and reset messages beyond the limit are skipped and logged as `Mail limit reached`. Counters live in memory and reset when the API restarts. Accounts never confirmed are deleted after `UNVERIFIED_ACCOUNT_DAYS`.

Recreate the API after changing these values. `GET /api/auth/config` reports the mode and the Turnstile site key the form uses.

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
6. Run `node scripts/verify-release.mjs` to check HTTPS assets, SPA routes, redirects, API health and private endpoints without credentials. Verify the demo, the sign-in screen and that `GET /api/auth/config` reports the intended registration mode. With mail enabled, use the [two-device test](../ARCHITECTURE.md#two-device-check).
7. Monitor `globemory_compose ps` and `globemory_compose logs --tail 100 api` for health, request failures and SMTP errors. Keep request bodies, token URLs and cookies out of logs.

### Stage 3 migration

Before applying `0001_country_years`, save a custom-format pg_dump of the production database outside the web root with mode 0600. Validate it with pg_restore --list. The migration retains the scalar year, backfills the arrays and gives each row a version. Pause journal writes from the old API during migration. Start the new API before switching the frontend. Verify the three authenticated collections return 401 without a session and follow the two-device check above.

For a frontend regression, switch the symlink back and keep the new API and database running. The old server writes only the scalar year and cannot safely accept writes against a database with multi-year marks. If API recovery is needed, stop writes and deploy a compatible fix. Keep all years and the backup until recovery is verified.

### Stage 9 place catalog

The journal database can run migrations 0008 and 0009 before the new catalog arrives. Back up PostgreSQL and validate the archive with `pg_restore --list`. The migration owner needs permission to install `pg_trgm`. Apply migrations through the regular release procedure. Existing GeoNames stops keep their IDs. Keep this API version when rolling back the catalog.

#### Regional release for Poland

Use this path to replace Poland alone. The country archive and 16 province extracts are independent of the global build. The default global publisher cannot load a regional artifact. Run one job at a time from the repository root on Linux with Python 3.11+, curl, at least 3 GiB available memory and at least 10 GiB free disk before starting. Check disk and RAM again before staging and publication. Keep the 8 GiB reserve and allow additional space for PostgreSQL indexes, WAL and backup. Avoid peak traffic.

```sh
python3 -m venv .cache/places/env
.cache/places/env/bin/pip install -r scripts/places-requirements.txt
export OPENBLAS_NUM_THREADS=1 OSMIUM_POOL_THREADS=2
nice -n 15 .cache/places/env/bin/python scripts/places.py --region poland PL
```

Retry the same command after interruption. It checks SHA-256 for each completed province and downloads missing or damaged extracts. Use `--refresh` once for a new release. Resume without that flag. Refresh the shared GeoNames countryInfo and admin1CodesASCII files when those change. Retain the filtered PBFs, `progress.json`, GeoNames archives and manifest under `.cache/places/regions/PL`. **Back up identity.sqlite outside the cache and restore it before each rebuild**. The country has its own block of negative IDs. The working database can be removed after validation. Inspect `review.csv` for ambiguous matches and compare counts, sources and checksums with the last release. A new country requires checking coverage, ID allocation, queries and disk capacity first.

Test the exact artifact on the migrated development database, including rollback and a second publication. Run these commands in Bash.

```sh
set -eo pipefail
region_db() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory_dev -v country=POL "$@"; }
region_check() { node_modules/.bin/tsx --env-file=server/local.env scripts/check-poland.ts "$@"; }
gzip -dc .cache/places/regions/PL/catalog.sql.gz | python3 scripts/stage-catalog.py | region_db
region_check --stage
region_db < scripts/publish-region.sql
region_check --benchmark
region_db -v rollback=1 < scripts/publish-region.sql
```

For production, back up and validate the database as above. Define `region_db` with `globemory_compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory -v country=POL "$@"`. Load the validated archive, check the staging counts, then run the same publish command. The transaction replaces only POL and saves the previous Polish rows in `previous_pol`. Readers can continue using the old catalog until commit. Verify searches, GPS, the other countries and saved stops. Use the rollback command above only to undo the release. It consumes the snapshot. Before another release archive the previous schema, verify that backup and move the schema out of the way. A failed stage or publication must be inspected before retrying. Rename a rejected `regional_catalog` schema to a unique quarantine name. Never use the global rollback for a regional batch.

#### Czechia and Slovakia

Apply the regional procedure above to one country at a time. Use the same verified artifact for development and production. Keep the 8 GiB reserve and store a separate backup of each identity registry. The staging schema is shared, so finish the first publication before loading the next country.

| Country | Import arguments | Directory | SQL country | Snapshot |
|---|---|---|---|---|
| Czechia | `--region czech-republic CZ` | `regions/CZ` | `CZE` | `previous_cze` |
| Slovakia | `--region slovakia SK` | `regions/SK` | `SVK` | `previous_svk` |

For example, after building the Czech artifact and applying migrations, use the development database as follows.

```sh
set -eo pipefail
iso=CZ
country=CZE
regional_db() { docker compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory_dev -v country="$country" "$@"; }
regional_check() { node_modules/.bin/tsx --env-file=server/local.env scripts/check-region.ts "$country" "$@"; }
gzip -dc ".cache/places/regions/$iso/catalog.sql.gz" | python3 scripts/stage-catalog.py | regional_db
regional_check --stage
regional_db < scripts/publish-region.sql
regional_check
```

Set `iso=SK` and `country=SVK` for Slovakia. For production use the owner connection for staging and publication, then the runtime connection for the final search test. Check both countries and run the Poland regression test after the second switch. The staging test checks collisions with live source IDs, missing GeoNames IDs, local names, aliases and GPS results. The rollback command is `regional_db -v rollback=1 < scripts/publish-region.sql` with the corresponding country selected. Make sure that no pending release occupies `regional_catalog` first.

#### Switzerland, Germany, United Kingdom and United States

Use the same virtual environment as for Poland. Large boundary groups require the osmium CLI on PATH (tested with osmium-tool 1.19). The batch script also supports a local package unpacked under `.cache/places/osmium/usr` on x86-64 Linux. Run `bash scripts/prepare-regions.sh CH DE GB US` from the repository root. This prepares files only. It serializes country builds and retries failed countries four times in total. Rerunning the command rechecks each completed part and reuses matching filtered extracts. Logs are in `.cache/places/<ISO2>-build.log` and progress is in `.cache/places/regions/<ISO2>/progress.json`.

| ISO2 | ISO3 | Geofabrik | Extracts |
|---|---|---|---|
| CH | CHE | switzerland | 1 |
| DE | DEU | germany | 29 across 16 states |
| GB | GBR | united-kingdom | 47 English counties, Scotland, Wales, Ireland and Northern Ireland |
| US | USA | us | 50 states and DC, with California split in two |

The GB build filters out the Republic of Ireland using country attribution. The USA build excludes overlapping macroregions and territories with separate ISO codes. Namespaced IDs such as `us/texas` map to flat filenames. For cross-border relations above the 32 MiB memory threshold the importer merges at most six filtered files at once, keeps the newest object versions and retries geometry assembly for unresolved relations. Relations with missing foreign members are counted separately.

Run `bash scripts/stage-region.sh CH` for the first local staging test. It verifies checksums, requires a free staging schema, loads the archive into globemory_dev and checks regional searches, source IDs and GPS. Use the other ISO2 codes for subsequent countries. Follow the same publication, regression, backup and rollback steps as above with the corresponding ISO3 code. After loading the same archive on production, run `scripts/retain-regional-places.sql` as the owner with `ON_ERROR_STOP=1` before publication. This step is included in local staging. It preserves seven GBR records from Gibraltar and six historical USA settlements. For DEU it skips ten reviewed OSM objects already assigned to POL. Recheck these exceptions before refreshing the countries. Verify each identity registry separately and preserve its backup before replacing any artifact.

#### Global build on a separate host

Build on a separate Linux host with Python 3.11+, osmium-tool and scratch space for the [planet PBF](https://planet.openstreetmap.org/pbf/), filtered PBF, disk-based location index, SQLite databases and compressed output. Check free space on the build host and database host, including temporary files, WAL and two catalog versions. The download alone was 96.5 GB in December 2026. Reserve a large scratch volume for `TMPDIR`. Keep raw files outside the web root.

```sh
mkdir -p .cache/places
python3 -m venv .cache/places/env
. .cache/places/env/bin/activate
pip install -r scripts/places-requirements.txt
osmium tags-filter planet-latest.osm.pbf \
  nwr/leisure=park,nature_reserve,garden nwr/boundary=national_park,protected_area \
  nwr/historic nwr/tourism=attraction,museum,viewpoint,zoo,theme_park,aquarium,gallery \
  nwr/natural=peak,volcano,beach,cave_entrance,cape nwr/waterway=waterfall \
  nwr/water=lake nwr/place=island,islet nwr/amenity=arts_centre,planetarium \
  -o .cache/places/filtered.osm.pbf
npm run places:prepare -- --pbf .cache/places/filtered.osm.pbf
```

The importer downloads and caches GeoNames dumps. For a refresh replace those source files together. **Back up and reuse `.cache/places/global/identity.sqlite` on every build** so OSM IDs are never reassigned. Keep the matching database, manifest, input versions and review.csv with each release. Inspect ambiguous matches, unmapped features and changes in category counts. Verify the SHA-256 of catalog.sql.gz against manifest.json after transfer.

Use a separate test database for a regional rehearsal. Pass `--sample VE --pbf venezuela-latest.osm.pbf` with a [Venezuela extract](https://download.geofabrik.de/south-america/venezuela.html). This uses VE.zip without the supplemental worldwide alias dump, writes to `.cache/places/VE`, and omits the global publication marker. Load the sample with the staging command below and run the checks. The publication script rejects samples.

For local development, `npm run places:import` stages the prepared global artifact, checks it, then switches the local development catalog. For deployment use the migration owner and a private shell with DATABASE_URL set to the same database. Run these steps from the release checkout.

```sh
set -o pipefail
gzip -dc .cache/places/global/catalog.sql.gz | python3 scripts/stage-catalog.py | globemory_compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory
node_modules/.bin/tsx scripts/check-places.ts
globemory_compose exec -T db psql -v ON_ERROR_STOP=1 -U globemory -d globemory < scripts/publish-places.sql
```

Staging builds and analyzes indexes in `incoming_catalog`. Confirm the four Venezuela queries, the Caracas GPS lookup, and Milan, Como and Bellagio before release. Run `node_modules/.bin/tsx scripts/check-places.ts --benchmark` with five clients, measuring p95 for prefixes, spelling corrections and batches of 100 GPS points against 200 ms, 400 ms and 2 s respectively. Record build time, database size and peak RAM. Inspect query plans on slow searches without logging users' search terms or coordinates.

The switch preserves `previous_catalog` and uses a five-second lock timeout. If validation fails before switching, the public catalog stays active. To reverse a completed switch run the same psql command with `scripts/rollback-places.sql`. This restores the prior tables and leaves the new ones staged. Archive the previous schema before the next release. Recheck a preexisting trip and edit its note on another device. Confirm that snapshot coordinates, photos and stop IDs are unchanged.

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

Check available memory with a full-size phone picture and check disk capacity before enabling testers. Allow for up to 400 MiB of originals per account plus WebP versions, in-flight writes, terrain and database growth. The API reads `PHOTO_LIMIT` (200 per account), `TRIP_PHOTO_LIMIT` (100), and `PHOTO_STORAGE_MIB` (400) from its environment. Below 8 GiB of free disk space the API refuses new accounts and photo uploads with 507 `STORAGE_FULL`, in invite mode too. Sign-in, saved photos and journal edits keep working. `MIN_FREE_DISK_MIB` (8192) changes the threshold. Each refusal is logged as an error. Monitor free space, API error rates, processing times and queue age.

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

Installations that applied the place catalog migrations before this release already have a migration timestamp newer than `0008_aland_to_finland`. Migration `0011_reconcile_aland` repeats the same data move for them. It has no effect when `ALD` is already gone. The catalog and alias migrations keep their original timestamps under numbers 0009 and 0010.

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

#### Europe and Americas regional batches

Build from the repository root with the places virtual environment, the osmium CLI and the cached Natural Earth inputs described in `scripts/atlas_geometry.py`. Use `scripts/catalog-borders.py` to prepare detailed geometry. It uses the atlas assignments and the [public-domain Vatican boundary](https://www.geoboundaries.org/api/current/gbOpen/VAT/ADM0/). The Åland fallback needs the Finnish, Swedish and Åland GeoNames archives. San Marino uses the dedicated OpenStreetMap France extract. Keep filtered inputs, progress, manifests, identity registries, continuity files and previous versions outside the web root.

The 49 entries in `scripts/europe.json` exclude the six previously published European countries. The first generation uses `bash scripts/prepare-europe.sh`. With those inputs in place, run `bash scripts/rebuild-europe.sh` to build detailed packages with backups of the first generation. A fresh audit needs a read-only TSV export of source, place ID and country from the live catalog only. Keep the export private and use the same snapshot for both comparisons.

```sh
set -eo pipefail
mkdir -p .cache/places/audit
docker exec globemory-db-1 psql -X -U globemory -qAtc "COPY (SELECT s.source,p.id,p.country_code FROM public.place_sources s JOIN public.places p ON p.id=s.place_id) TO STDOUT" | gzip >.cache/places/audit/current.tsv.gz
.cache/places/env/bin/python scripts/audit-europe.py
```

Archive the first audit before alignment. Review the conflicts, missing IDs and shared sources. For this batch the exceptions were missing GeoNames records and cross-country OSM ownership. `scripts/align-europe.py` reads public place metadata for missing IDs and writes continuity files for the affected regions. Rerun the detailed build and audit. Confirm the three exception files are empty. Run `python3 scripts/test-europe.py` on the local dev database. Each test loads a separate temporary schema and removes its own tables. Tests exercise the regional staging layout with the application query code. They do not publish or test the combined production rankings. Historical snapshots need their own audit directory. Recheck the live snapshot before publication.

For American downloads use `OPENBLAS_NUM_THREADS=1 OSMIUM_POOL_THREADS=2 .cache/places/env/bin/python scripts/download-americas.py`. Reuse of completed filtered files requires matching checksums. A single ISO2 argument retries just that country. Run `.cache/places/env/bin/python scripts/verify-americas.py` after completion. The scope includes the 52 atlas entries plus French Guiana, Guadeloupe, Martinique and the Caribbean Netherlands. These four are separate inputs for future integration into their parent catalogs. Do not publish them as replacements for their parent countries. Overlapping extracts need geographic attribution and deduplication before publication.

The Canadian batch splits British Columbia and Nunavut into districts. Yukon uses the OpenStreetMap France extract because the Geofabrik checksum endpoint returned 404 during this run. The GeoNames codes for participating territories are used as input keys only. The reported byte totals cover the selected PBF sources before filtering, including previously verified USA files. They exclude retries and GeoNames traffic. Raw regional PBF files are removed after filtering and checksum verification. The local copies contain selected places and referenced geometry, not all OSM features.

#### European publication and ownership corrections

The December release used `scripts/check-frontiers.py` to validate separate IDs for ambiguous objects and retry assembly of incomplete relations. The 24 remaining regional occurrences are excluded from geometry-based matching. `scripts/review-ownership.py` compares the archived pre-alignment conflicts against live coordinates and requires agreement across source IDs before moving a negative place ID. The reviewed 2,214 changes were applied once via `scripts/relocate-europe.sql` with the reviewed TSV streamed into the marked COPY section and terminated by a backslash and a dot. The original columns are in `europe_ownership.original`. This was a one-time migration. Preserve these source-to-ID mappings in subsequent refreshes.

Before rolling back a region affected by the transfer, compare the affected IDs and source mappings with the ownership snapshot. For a full reversal of the December release run `scripts/undo-relocation.sql` first, then roll back affected regional batches in reverse order using their saved schemas. The undo script reverses all transfers together and checks the expected row count. Never run this reversal independently after newer changes without reviewing their impact. Both the registry backup and pre-release PostgreSQL dump are kept outside the cache under the deploy user's private data directory. The old European audit snapshot predates publication. Do not compare it to a new release as if it were the live baseline.

#### American PostgreSQL artifacts

Run `scripts/prepare-americas.py` with the places environment and osmium CLI. It builds 55 new country and territory files. The USA already has a published catalog. `scripts/complete-us.py` assembles a standalone staging copy from the original US package and the six previously retained records in PostgreSQL. Use the private current.tsv.gz export procedure above in `.cache/places/american-audit` for `scripts/audit-europe.py --americas`. Save conflicts before resolving them with `scripts/align-europe.py --americas`, rebuild affected inputs and repeat the audit. The US supplement is already present in the production comparison set. Test every archive with `python3 scripts/test-europe.py --americas`. Tests use real PostgreSQL in isolated development schemas and remove those schemas after reading the results.

Country replacement packages load into regional_catalog. The GF, GP, MQ and BQ supplements load into supplement_catalog to prevent replacing France or the Netherlands. Load each in its own empty staging database or isolated schema. Retain the American supplements in any future refresh of the parent country. The US archive is for reproduction and does not need to be published again. Use the manifest hashes to identify the tested versions.

Use `scripts/package-americas.py` after the staging tests. It checks the hashes of the files inside `.cache/places/americas-postgresql.tar` and writes `docs/americas-postgresql.json`. Keep the archive and identity registries outside Git.


#### December American publication

The production snapshot and registry backups are in the private regions backup directory. Before publication compare the live source, ID and country export with the audited baseline. Run `scripts/check-frontiers.py --americas`, `scripts/check-american-geometry.py` and `scripts/review-ownership.py --americas` with the places environment and inspect the reports in `.cache/places/american-audit`. The latter script expects the original USA mappings and is specific to the pre-release state.

The one-time release used `scripts/release-europe.py --americas --production` for the 51 replacement packages. The publication journal is `american-audit/published.jsonl`. Verify every archive against the complete SHA-256 manifest. For BQ, GF, GP and MQ rename both references to supplement_catalog in the first line of the decompressed SQL to supp_am_bq, supp_am_gf, supp_am_gp and supp_am_mq respectively before loading. Run `scripts/publish-supplements.sql` once. It preserves 81 existing places and combines names and tokens. The original rows are in american_supplements. Stream the reviewed moves.tsv into the COPY section of `scripts/relocate-americas.sql` as for Europe. Preserve the 610 corrected IDs from america_ownership.original in future releases, including any refresh of the USA.

Run `scripts/check-american-release.sql` as the owner. Compare names, sources and tokens with C+3 and confirm zero differences. Run `scripts/check-american-samples.mjs` through the production API container with Node in module mode. For reversal before subsequent changes, review the snapshots, run `scripts/undo-americas.sql` first, then `scripts/publish-supplements.sql` with `-v rollback=1`, then reverse the 51 journal entries using the regional rollback procedure. The original American archives describe the pre-correction inputs.

#### Asia and Oceania downloads

From the repository root source `.cache/places/import-env.sh` and set `export PLACE_BATCH=asia-oceania`. Run `.cache/places/env/bin/python -u scripts/download-americas.py` then `.cache/places/env/bin/python scripts/verify-americas.py`. These commands use scripts/asia-oceania.json and only prepare files. Reruns check saved parts and skip verified downloads. The final report is `.cache/places/audit/asia-oceania.json`. Russia, Turkey, Cyprus, Armenia, Azerbaijan and Georgia were covered in the European release. Hong Kong, Macao, Norfolk, Christmas Island and the Cocos Islands use separate extracts. Filter shared coverage by ownership during the future catalog build.


#### Asia and Oceania PostgreSQL archive

The December 23 archive is `.cache/places/asia-oceania-postgresql.tar`. Its SHA-256 is `cb116be975137d3e13d6b4575749125dd3ca9624a82af122c7122bf9b678eb92`. The 72 country files and six supplements are staging inputs. Each requires a separate empty schema in a migrated Globemory database. Verify the per-file hashes against `docs/asia-oceania-postgresql.json`. Merge CC and CX with AUS, TK with NZL and UM with USA. XA and XS are internal identifiers for OSM-only atlas areas ATC and KAS. They reuse verified extracts from Australia, India, Pakistan and China. The supplemental files create supplement_catalog and cannot replace a country. The production database was only read during preparation.

Use the places environment with `PLACE_BATCH=asia-oceania` and run `scripts/prepare-americas.py`. Use a fresh private source export in `.cache/places/ao-audit/current.tsv.gz` for `scripts/audit-europe.py --asia-oceania`. Review missing IDs and conflicts before applying continuity records. The December build retained 14 existing GeoNames IDs in IL, IN, IR, PK, SB and SY. Repeat the audit after rebuilding changed packages. Run `scripts/test-europe.py --asia-oceania` against globemory_dev, then `scripts/package-americas.py --asia-oceania` and `scripts/check-frontiers.py --asia-oceania`. Keep the identity registries backed up separately. The geometry report counts incomplete relations in the source extracts, including neighbouring countries. It does not imply the corresponding places are absent from GeoNames.

#### Remaining downloads

Use the same download and verification commands as for Asia with `PLACE_BATCH=remaining`. The 63 entries in scripts/remaining.json include the already filtered Svalbard and Jan Mayen extract from Norway, paired with separate GeoNames archives. Historical codes AN and CS have no separate current territory. The verified report is docs/remaining-downloads.json. Each region retains its source URLs and checksums in progress.json and downloads.json. No PostgreSQL publication is part of this step.

#### December Asia and Oceania release

The private pre-release PostgreSQL dump and registry snapshots are under the deploy user's local Globemory regions directory. The source export matched the reviewed baseline before publication. Keep the release log in `.cache/places/ao-audit/published.jsonl`. Each journal entry represents a country that passed a live name lookup, GPS check, count comparison and API health check.

The one-time command `scripts/release-europe.py --asia-oceania --production` loads 72 countries, largest first. The Australian staging schema includes CC and CX, and New Zealand includes TK. The three remaining additive inputs use `scripts/stage-ao-extras.py`, followed by `scripts/publish-ao-extras.sql` once as the catalog owner. Keep ao_um, ao_xa and ao_xs as rollback inputs. Check the six supplements using scripts/check-ao-samples.mjs in the running API container. Run scripts/verify-ao-live.py on the host for full sorted comparisons with C+3.

For a reviewed reversal before any subsequent update, verify the saved schemas and references, undo the additive transaction with `scripts/publish-ao-extras.sql` and `-v rollback=1`, then reverse the journal in order from newest to oldest with the regional rollback procedure. The AU and NZ snapshots include the original territories. Revisit these procedures after any later changes.

Old disposable work databases and several earlier audit files were compressed individually with Zstandard. The paths in `.cache/places/ao-audit/compress.log` have a .zst suffix on disk. Restore a required work file with `zstd -dk path/to/work.sqlite.zst` before rerunning a historic SQLite audit. Identity registries, release manifests and staging files remain directly accessible.

#### Remaining PostgreSQL packages

Use the places environment with `PLACE_BATCH=remaining` and run scripts/prepare-americas.py. Run scripts/audit-europe.py, scripts/test-europe.py, scripts/package-americas.py and scripts/check-frontiers.py with `--remaining`. The December build used scripts/remaining-baseline.py to include the reviewed Asia and Oceania sources while that publication was running. Use a fresh live export in rem-audit/current.tsv.gz for any future comparison. Inspect differences before applying continuity records. The identities of already published Norwegian OSM features take precedence in SJ. Some GeoNames keys now point to inherited negative IDs, which require the C+3 exceptions table on publication.

The tested archive is `.cache/places/remaining-postgresql.tar` with SHA-256 `ad17b0edc7f8a9e2f816d5b8acfd8db5891726ea10cbee1ed554c04607438723`. Its 58 country packages and five supplements are for staging. Merge SJ and BV with NOR, RE and YT with FRA, and GI with GBR. Preserve existing source links, aliases and tokens. Review the merged data against production before publishing. No remaining-region package was published in this step.

#### Final world publication on 2026-12-23

All 63 packages above are live. The archive and the pre-publication source, place ID and country mapping matched the reviewed snapshot. The full database backup is `~/.local/share/globemory/regions/pre-world-20261223T145445Z.dump` with its adjacent checksum. Keep both and the reversal schemas until the next reviewed refresh.

The one-time release ran `scripts/release-europe.py --remaining --production` for 58 regions, then `scripts/stage-ao-extras.py --remaining` and `scripts/publish-world-supplements.sql` once for the other five. The journal and validation logs are in `.cache/places/world-audit/`. Run `scripts/check-world-extras.sql` as owner and `scripts/verify-ao-live.py --remaining` against this release to verify the merged catalog. The latter expects this exact journal and place count. See [production measurements](../docs/world-release.json).

The original Australian package included CC and CX. During this release `python3 scripts/publish-ioa.py --production` moved their 127 existing IDs to IOA. Future imports must keep CC and CX in IOA and exclude them from AUS. The historical Asia and Oceania manifests still describe the earlier combined package.

For a reviewed reversal before further updates, check references from trips and the backup checksum first. Reverse the five additions together with `scripts/publish-world-supplements.sql` and psql option `-v rollback=1`. Reverse the regional journal newest first using the saved previous schemas and `scripts/publish-region.sql` with the three-letter country code and `-v rollback=1`. To restore the original Australian assignment separately use `python3 scripts/publish-ioa.py --production --rollback`. Recheck health, references and the original source mapping after reversal.

#### Catalog performance release, 2026-12-23

The active API image `globemory-api:c3-perf-20261223` derives from `globemory-api:c3-20261221` with only the compiled catalog module replaced. The database and web bundle are unchanged. Keep CATALOG_C3=1. For rollback restore RELEASE=c3-20261221 in /etc/globemory/api.env and recreate only the API with the existing Compose procedure. Check /api/health.

Run each measurement in a fresh process. The first mode measures initial and repeated typos before benchmark warm-up. See [measurements and limitations](../docs/catalog-performance.md).

```sh
for mode in first quality bench; do
  docker exec -i globemory-api-1 node --input-type=module - "$mode" < scripts/catalog-lab/global.mjs || exit 1
done
```

#### C+3 writer and global catalog exchange

On 2026-12-23 production switched to compact-only writes. Keep CATALOG_C3=1. The public place_names, place_sources and place_tokens relations are now read-only compatibility views for the API. Do not drop catalog_c3 or rerun install-c3.sql. For a rehearsal use the [isolated runner](../scripts/catalog-lab/only/README.md). Never run the switch or recovery fixture on the live database. Staging pipelines must pass the decompressed, verified package through `python3 scripts/stage-catalog.py` before psql. It chooses empty indexed templates when public.place_tokens is a view.

The regional, American, Pacific and final supplement publishers use the installed c3_writer.apply_batch procedure in that mode. With physical legacy tables they still follow the existing write path. The global publisher supports legacy-only and compact-only modes. A dual-write database continues to reject global swaps. Compact global publication moves the old shared tables into previous_catalog and the old compact schema into previous_c3. Both are needed for reversal. A reversal retains the withdrawn release in undone_catalog and undone_c3. Resolve existing release schemas explicitly before republishing. Preserve all prior source mappings, territory coverage and trip references.


#### Completed production cutover

See [measurements and recovery notes](../docs/c3-cutover.md). The old tables and c3_retired schema are gone. The pending reversal script is no longer applicable. The pre-switch database dump and its SHA-256 sidecar are under the deploy user's private regions directory on this VPS. The pre-switch archive covers PostgreSQL, including journals and accounts. It excludes external photo files and cluster roles. Do not overwrite current user data with an older dump.

For a catalog recovery, stop catalog publication, preserve a current backup and restore the old dump to an isolated cluster. Review post-switch changes before extracting just the needed catalog relations. Recreating the old tables from current compact data is also possible using the empty templates and the isolated recovery test as a reference. Budget space for indexes, WAL and temporary files first. The historical full-volume runner expects a pre-switch database. Never run the switch or finalization a second time on this release.
