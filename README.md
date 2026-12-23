# Globemory · Personal travel atlas

Every journey leaves a trace.

Globemory is a private travel journal in closed testing. **Explore demo** opens a fictional atlas you can search and replay. **Create account** opens account registration for [invited testers](docs/tester-invitation.md). Returning travelers can choose **Sign in**. Both links open the atlas when signed in. Choose **Mark countries** to record visits from the globe or the searchable list. Changes save automatically. **Add a journey** records a route with places, notes and private photos. **Want to visit** keeps a separate country wish list.

Open **Statistics** from the atlas counters or the tab beside **Want to visit**. Select a year to see the countries you visited, your journeys, places and photos. The charts distinguish first recorded visits from returns. Undated countries count towards your all-time totals and [estimated land area](ASSET_CREDITS.md#land-area-estimates). See the [desktop](docs/screenshots/statistics/1440x900.jpg) and [mobile](docs/screenshots/statistics/390x844.jpg) views.

**Add photos** opens the gallery directly from the atlas. You can also drop files on the globe. Select up to 200 JPEG, HEIC, WebP or PNG files. The browser reads the camera dates and GPS coordinates, then sends coordinates and file digests to the private API to suggest places and identify duplicates. Select a thumbnail to move it, exclude it or set a cover. Choose **Edit** beside a stop to move the group. You can assign a place manually when GPS is missing.

If the gallery shows a location but the photo arrives without GPS, try **Choose original from files** and select the same image from DCIM/Camera. With multiple photos, select the affected thumbnail first. **Photo information** shows the lookup result. Confirm suggested places from nearby photos or use the place search.

Review each suggested journey and choose whether to create it or add to an existing one. The app uploads originals only after you confirm. Keep the tab open during upload. If you close it, select the files again to skip photos already saved on your account.

![Globemory home](docs/screenshots/home/1440x900.jpg)

## Local development

Use Node.js 22.12 or newer in the 22.x line with npm and Docker Compose. The project was tested with Node.js 22.24.

```sh
npm ci
npm run db:start
npm run dev
```

For local search, [prepare and import the place catalog](deploy/README.md#stage-9-place-catalog). Manual stops work on an empty catalog. The test database uses an offline sample.

Open [the local site](http://127.0.0.1:5173) using the exact origin shown. Register with `alice@example.test` or `bob@example.test` and open [Mailpit](http://127.0.0.1:18025) to confirm your email. The development API listens on port 3101. PostgreSQL and Mailpit bind to loopback. The [two-device check](ARCHITECTURE.md#two-device-check) covers the journey editor.

| Product view | Desktop | Phone |
| --- | --- | --- |
| [Home](http://127.0.0.1:5173/) | [Preview](docs/screenshots/home/1440x900.jpg) | [Preview](docs/screenshots/home/390x844.jpg) |
| [Demo](http://127.0.0.1:5173/demo) | [Preview](docs/screenshots/demo/1440x900.jpg) | [Preview](docs/screenshots/demo/390x844.jpg) |
| [My atlas](http://127.0.0.1:5173/atlas) | [Preview](docs/screenshots/atlas/1440x900.jpg) | [Preview](docs/screenshots/atlas/390x844.jpg) |
| Mark countries | [Preview](docs/screenshots/mark-countries/1440x900.jpg) | [Preview](docs/screenshots/mark-countries/390x844.jpg) |
| Your travels | [Preview](docs/screenshots/my-travels/1440x900.jpg) | [Preview](docs/screenshots/my-travels/390x844.jpg) |
| [Page not found](http://127.0.0.1:5173/no-such-place) | [Preview](docs/screenshots/not-found/1440x900.jpg) | [Preview](docs/screenshots/not-found/390x844.jpg) |

## Record visits

Choose **Mark countries**, then tap countries on the globe or search by name or three-letter map code. **Visited** narrows the list to your selections and journeys. Tap a marked country again to add, change or remove years. Clear all its years to keep an undated mark. **Remove country** clears only the manual mark. **Done** returns to the atlas after the last write succeeds.

**All time** counts each country or territory once across manual marks and journey stops. Amber indicates an unknown year. Green fades with time since the most recent known visit. Select a year to show just those visits. Search, editing, counts and year selection also work without WebGL.

## Record journeys and plans

Choose **Add a journey** in the atlas or open a visited country to prefer its places. Search for a town, park or attraction. Add a city or country to narrow the results. Use **Choose on the map** to position a custom pin, then confirm its name and country. **Enter manually** accepts coordinates in decimal degrees. Add optional dates, a journey type and notes at each stop. The arrows change the order. **Save journey** opens the numbered route. The connecting line illustrates the order of visits.

Open **Journeys** to view, edit or delete a trip. A return to the same place counts once in the selected year or across all time. Deleting a trip preserves manual country marks.

Choose **Want to visit** and select a country on the globe or list. Save an optional note. A new visit moves the plan to **Completed** with the note intact. Reopen it to plan a return. Plans stay separate from visit counts.

| View | Desktop | Phone |
| --- | --- | --- |
| Search places | [Preview](docs/screenshots/place-search/1440x900.jpg) | [Preview](docs/screenshots/place-search/390x844.jpg) |
| Custom pin | [Preview](docs/screenshots/place-pin/1440x900.jpg) | [Preview](docs/screenshots/place-pin/390x844.jpg) |
| Journey editor | [Preview](docs/screenshots/journey-editor/1440x900.jpg) | [Preview](docs/screenshots/journey-editor/390x844.jpg) |
| Route | [Preview](docs/screenshots/journey/1440x900.jpg) | [Preview](docs/screenshots/journey/390x844.jpg) |

## Journey photos

Choose **Add photos** at any stop. Pick JPEG, PNG, WebP or HEIC files up to 25 MiB and 60 megapixels each. Choose **Cover** to place one photograph on the globe. **Save journey** saves the route before uploading. Keep the tab open until the upload finishes. **Retry** resends one failed file. After a reload, select unsent files again.

Open a thumbnail to view the large photo, swipe or use the arrow keys to browse, or change its stop or cover status. Deleting a stop or journey deletes its photos and originals. The [mobile preview](docs/screenshots/photos/390x844.png) shows a test journey. The local API stores originals and generated WebP files in `.cache/photos` by default. Keep this directory private and separate from the public demo assets. See the [deployment guide](deploy/README.md#private-journey-photos) for quotas and backups.

## Explore your map

Choose **Legend** to read the years behind the country colors. The legend follows the visible visits or the wish list. **Explore map** makes room for the globe in the private atlas and public demo. Select a print to preview a memory, then choose **View details** to return to the journal. Escape closes an open preview before leaving exploration. Browser full screen is optional.

The home page shows a short sequence using fictional journeys. Touching the map or using its controls stops the sequence. Use the replay button to start again. Reduced motion shows the finished globe immediately.

## Design Lab

[Signature Atlas refinement](http://127.0.0.1:5173/design-lab/refinement) compares three layouts and legends captured from the same fictional fixture and three live home sequences. See the [measurements and screenshots](docs/screenshots/refinement/README.md).

Use the [Design Lab](http://127.0.0.1:5173/design-lab) to compare the original prototypes. These routes share one fictional collection and keep the design switcher.

| Prototype | Starting scene | Desktop preview |
| --- | --- | --- |
| [Signature Atlas](http://127.0.0.1:5173/signature-atlas) | A memory for the local calendar day | [Day](docs/screenshots/signature-atlas/1440x900.jpg) · [Blue hour](docs/screenshots/signature-atlas/1440x900-night.jpg) |
| [Modern Atlas](http://127.0.0.1:5173/modern-atlas) | The Amalfi coast | [View](docs/screenshots/modern-atlas/1440x900.jpg) |
| [Cinematic Earth](http://127.0.0.1:5173/cinematic-earth) | Into the fjords | [View](docs/screenshots/cinematic-earth/1440x900.jpg) |
| [Expedition Journal](http://127.0.0.1:5173/expedition-journal) | Dolomites at dawn | [View](docs/screenshots/expedition-journal/1440x900.jpg) |
| [Living Atlas](http://127.0.0.1:5173/living-atlas) | Letters from Como | [Day](docs/screenshots/living-atlas/1440x900.jpg) · [Night](docs/screenshots/living-atlas/1440x900-night.jpg) |

## Explore Signature Atlas

Open [Signature Atlas locally](http://127.0.0.1:5173/signature-atlas). Select the large print to enter a full-screen photo story. Escape returns focus to the print. Choose **Search** and try “Italy”, “Bellagio”, “2026-04” or a phrase from a note. Search and **Surprise me** use the visible journeys.

Choose **Italy** in the search results, open **Letters from Como**, then select **Bellagio**. The back buttons retrace the map views. Replay the current timeline, revisit a single country, or replay the stops of one journey. Open **Settings** for filters, color scales, projection, photo markers and lighting. Automatic lighting follows the device color scheme.

## Explore the original designs

- In [Living Atlas](http://127.0.0.1:5173/living-atlas), click the Varenna print. Scroll past the [cover photograph](docs/screenshots/living-atlas/story.jpg) for the [story](docs/screenshots/living-atlas/story-page.jpg), a route sketch and a keepsake. Select a stop to locate it, or press Escape to return to the print. The moon switches to blue hour and remembers the preference locally.
- In [Modern Atlas](http://127.0.0.1:5173/modern-atlas), choose **Positano, Italy** or the highlighted Italian coast. The [country chapter](docs/screenshots/modern-atlas/country.jpg) collects three journeys. Open **The Amalfi coast** and select a [numbered stop](docs/screenshots/modern-atlas/route.jpg). Each back button restores the previous view.
- Select a year to reveal its journeys. Modern Atlas and Signature Atlas also have a month slider. Use the small chevron to fold the timeline. On a phone, drag the panel grip up or down, swipe sideways between journeys or open the map controls with the layers button.

## Try a comparison

1. Open Modern Atlas, choose 2024 and select Single year. Filter by Italy.
2. Open the chapter and select a stop. Return to the globe, then use the design name in the header to change layouts without losing the selection.
3. Clear filters. Start Replay journeys, pause on a memory, change speed or jump to a year.
4. Open Album. Use arrow keys or a horizontal swipe, then open a photo's location. Journeys also provides a non-map route to each entry.

The heart on the lab saves a preferred design to localStorage. Trip hearts change favorites for the current exploration session. Returning to the lab starts a new session. All dates, activities and notes describe a fictional traveler. The album contains 54 locally optimized, individually credited photographs for 18 trips across 16 countries on four continents between 2017 and 2026.

## Verify the build

```sh
npm run db:start
npx playwright install chromium
npm run check
```

The check runs unit tests, API integration tests, both builds and Playwright. The API tests and Playwright reset the dedicated local `globemory_test` database. Run these suites sequentially. Playwright starts the test API on port 3102 and the Vite preview on 4173. Set `CHROMIUM_PATH` to use an existing compatible Chromium executable. The visual suite regenerates [the screenshots](docs/screenshots). See [deployment and mail setup](deploy/README.md) for the public domain.

## Regenerating relief

The processed assets are already included. The optional commands below are for changes to the cartography or sample routes. See [asset credits](ASSET_CREDITS.md) for the source data.

- Unpack Natural Earth Shaded Relief and Ocean Bottom in a directory with `SR_50M.tif` and `OB_50M.tif` at its root. Run `node scripts/build-relief.mjs /path/to/rasters` to rebuild both WebP pyramids.
- [Compare the close-up map in seven regions](docs/screenshots/topography/README.md). Topography loads from zoom 4 on the globe, personal atlas, demo, Modern and Signature views. Set `VITE_TOPOGRAPHY=false` before building to restore the previous map. The default build uses the API to fetch uncached heights.
- The versioned vector archive is checked in. To rebuild it from the repository root, run `npm ci`, install `pmtiles==3.8.2` and `shapely==2.2.0` in a Python virtual environment and run `python scripts/build-topography.py`. The first run downloads Natural Earth v5.1.2 to `.cache/terrain/data`. Run `npm test` to validate the generated archive. Increment the archive version in the builder, client and tests when publishing changed data.
- Run `node scripts/build-routes.mjs` to fetch missing Mapzen elevation tiles, shade them locally and write the 18 route sheets with their coordinate index. The default cache is `.cache/terrain`. Review the attribution when adding new regions.
- Run `python scripts/build-island.py` in the same environment to redraw the island on the 404 page. Only `shapely` is required.
- Run `npm run format`, `npm test` and `npm run build` after regenerating the assets.

## Implementation

React, strict TypeScript, Vite, Tailwind CSS, Motion, React Router, Lucide, MapLibre GL JS, Natural Earth, Vitest and Playwright. The UI, fonts, base map and photos are local. The server proxies and caches elevation and OpenFreeMap street tiles. See the [mobile atlas comparison](docs/screenshots/mobile-atlas/README.md) and [deployment switches](deploy/README.md). WebGL2 enables map interaction. Without it the journal, timeline, album and filters stay available.

- [MVP roadmap (in Polish)](MVP_ROADMAP.md)
- [Implementation plan](IMPLEMENTATION_PLAN.md)
- [Design decisions](DESIGN_DECISIONS.md)
- [Architecture and API migration](ARCHITECTURE.md)
- [Prototype review and test evidence](PROTOTYPE_REVIEW.md)
- [Photo, map and font credits](ASSET_CREDITS.md)

Code is covered by the repository's MIT license. Photographs retain their individual terms. See [third-party notices](public/licenses).
