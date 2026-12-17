# Architecture

## Application boundaries

- `src/main.tsx` mounts React Router and Motion. Home and `/atlas` share the start view. Its actions render independently of the lazy WebGL globe. A local still of the empty globe covers initial loading and replaces the interactive map on devices without WebGL2.
- `/demo` opens Signature Atlas with the fictional collection and a link to registration that redirects active sessions to `/atlas`. The comparison interface lives at `/design-lab`. All five prototype slugs reuse one lazy explorer route. Switching designs preserves the mounted experience and WebGL canvas. Leaving it releases the map. The public demo has its own React key to reset selections when entering from a prototype.
- `src/lab` owns the covers, preference, palettes and design comparison. The preferred theme, Living Atlas blue hour setting, Signature Atlas lighting and marker visibility use separate localStorage keys. Blocked storage leaves the in-memory controls usable.
- `src/Explorer.tsx` coordinates selections, filters, replay, reader state and camera snapshots. It derives a single scene for the renderer. The five compositions choose different presentation order, controls, photography and map layers.
- `src/components` provides the memory, reader, timeline, tools and native modal dialogs. The photo viewer and grid are loaded on demand. A mobile photo swipe and arrow keys use the same wrapped index.
- `src/domain` holds typed models, filtering, dates, color functions, statistics, route splitting and camera framing. It has no dependency on React or WebGL.
- `src/domain/journal.ts` defines the generic TypeScript repository contract and personal journal types. The HTTP user repository reads country marks and trips in parallel after the session check. Independent country marks can contain multiple years or none. Personal trips support stops without photos. The atlas is empty only when both lists are empty. The shared loading hook ignores results after unmount, exposes retry on failure and keeps these cases separate from an empty search.
- `src/data/journal.ts` supplies the demo repository for the public demo and comparison routes. Each fictional trip contains dated entries with a primary photograph, photo list and place. Country membership works across borders and repeat visits. Routes use longitude first. The demo has one route per trip and a single photograph per entry.
- `src/globe` owns renderer resources, map events, styling, route animation and the imperative camera commands. `src/styles` holds shared layout, theme-specific rules and mobile adaptations.
- `src/prototypes` contains the Modern Atlas chapter and plate, the Living Atlas composition, Signature Atlas discovery and navigation, and the lazy full-screen story. Both photographic layouts use the same print component. Native dialogs allow a nested viewer to close back to the same point in the story. The print receives keyboard focus after closing. The hero selects a source using both screen dimensions. Local metadata supplies width, height, dominant tone and optional crop position.
- `src/hooks/useAtlasNavigation.ts` keeps the navigation level, country, selected photo and a stack of camera snapshots. Lateral navigation at the same level leaves the parent intact. Changing the time selection or filters clears the stack.

## Time and color

The repository returns trips in ascending start-date order. Type, country, continent and favorite filters apply before a time slice. A country match includes the complete trip with all its stops. History includes start years up to the selected year. Single year uses equality. The month cutoff in Modern Atlas and Signature Atlas includes journeys starting through the last day of the selected month. New and revisited counts compare unique country codes against earlier matching years. The country summary uses the full duration of each journey that includes the country and counts only local photos. Display dates use UTC. Anniversary matching compares the viewer’s local calendar day to the recorded month and day, including a seven-day window across New Year.

The original designs replay all trips matching the non-time filters. Signature Atlas builds replay frames from the visible time slice. World playback follows the slice in chronological order. Country playback uses journeys that include the country and chooses a local cover. Journey playback reveals successive stops, including intermediate waypoints. The map receives one growing route while the reader retains the complete trip. An index of −1 yields an empty map. The replay hook advances from the opening view to a camera flight. The route appears after movement finishes. The photo and notes follow the drawing interval and cover decoding. The final step resets the overview and displays totals. Cursor changes cancel the previous timers and invalidate pending flight completions. Reduced motion skips animated travel and drawing. Choosing a year seeks to that year's final matching trip and pauses. The timer is cleaned up between steps, while the reader is open, and on unmount. Exit restores the previous time view and camera. Selecting a location during replay opens that memory in history mode.

The latest visible photo date for each country determines its fill. Memory Fade uses a per-theme five-step palette. Warm to Cold uses the same age buckets. The boundaries are 0, 1, 3, 5 and 8 calendar years. Year Colors uses a fixed ten-color cycle, unique across the demonstration decade. Its legend derives from visible years. If the collection grows beyond ten years, extend this scheme. Markers, the legend, dates and the journey list supplement the colors. Statistics derive from the same time slice. Days are inclusive and summed per trip.

## Geography and resource lifetime

MapLibre's worker is bundled with Vite's worker URL import. The map uses the same sources for globe and Mercator. Natural Earth country polygons are processed as GeoJSON tiles in the worker. Zooming past 3.7 loads a regional detail file and reveals individual stops. City names and waterways appear at larger scales. The cinematic settlement layer loads when needed. A CSS limb shade tracks the projected globe radius. No remote tile or font server is required.

Lines crossing the antimeridian split into separate segments at opposite edges. Great-circle samples connect successive cinematic memories. The camera unwraps longitudes for route bounds. The chapter uses the existing map and restores the previous center and zoom on close. A resize observer updates the canvas. Each scene removes its listeners and cancels its line animation when replaced. If WebGL2 fails, the screen retains the independent journal controls.

Modern Atlas and Signature Atlas add two 512 px WebP raster sources at zoom levels 0 through 4, followed by refined outlines for nine countries on close approach. At route scale a single reusable image source displays a shaded local relief. Its Web Mercator bounds also project the SVG route in Living Atlas. Geographic text and prints use the live map projection, reject points on the reverse side and reserve space for nearby labels. Only visible prints acquire image elements. Repeated clicks on a count badge zoom in progressively. Each layout pass diffs visible elements against the previous frame and updates the DOM outside React. The mobile panel has three heights and the renderer observes changes to its available space.

## Signature Atlas

`src/domain/signature.ts` defines the capability matrix, calendar fallback, search and playback selection. The presentation, timeline and renderer read the same capabilities. Geographic labels and prints share a collision pass. Signature Atlas favors the selected print at world scale, adds covers as the user zooms, and reserves space for numbered stops. The photo switch leaves the vector markers and labels intact.

Navigation uses world, country, journey and place levels. Search can enter any of the latter three directly. The atlas remembers the prior camera, selection and country in each stack entry. Playback stores the camera separately and leaves the navigation stack intact. Filters and the timeline stay in the mounted explorer. The initial local day picks a past anniversary within a week or a deterministic daily cover. Search runs locally over the visible trips and normalizes case and accents.

## Stage 2 · Node.js and TypeScript REST API

Fastify serves same-origin JSON under `/api`. Drizzle migrations create the PostgreSQL schema. The catalog pairs the map's country codes and names with continents. Run `npm run db:generate` after schema changes, review the SQL, and run `npm run db:migrate` for development.

The account routes under `/api/auth` expose email sign-up and sign-in, verification, resend, sign-out, password recovery and a minimal session lookup. Better Auth uses PostgreSQL sessions. Each private request checks a verified email against the server's tester list. Changes to the list take effect when the API container is recreated. Verification and password reset links carry tokens in the URL fragment. Opening a verification link triggers one same-origin POST in the SPA. Success replaces the URL with the sign-in screen without starting a session. An existing session remains active. A plain GET cannot verify an address. Link scanners executing JavaScript may trigger the POST. Recovery submits its token only after both password fields match. A password reset revokes sessions on every device.

Both messages use the shared HTML and plain-text renderer in `server/emailTemplates.ts`. Host the public graphics under `/mail/` before enabling a new template. Keep them available for previously delivered mail. Rebuild them with `node scripts/build-mail-art.mjs` after changing the globe or mark. Mailpit checks both versions against the same link. Playwright generates previews with synthetic tokens, checks narrow layouts and tests the action with images blocked.

The private API uses `GET /api/v1/country-marks`, `PUT` or `DELETE /api/v1/country-marks/:code`, `GET` or `POST /api/v1/trips` and `GET`, `PUT` or `DELETE /api/v1/trips/:id`. Writes require the configured Origin. The country editor uses versioned writes described below. The session determines ownership. Trip writes replace the ordered stop list atomically. Include an existing stop's `id` to keep it, omit the ID to create a stop and omit a stop from the list to remove it. Composite foreign keys enforce ownership across trips, stops and photo metadata. File uploads arrive in stage 5.

## Stage 3 · Countries and territories

The private atlas loads the authenticated `GET /api/v1/countries` catalog alongside the journal. Both country geometries use the same 242 codes. The panel owns the active selection and passes colors and a pick handler to the existing start globe. The renderer draws a separate wash above the relief. Country selection replaces click-to-zoom only while marking. All controls remain available through the list after WebGL failure.

A mark has a country, sorted distinct `years` and a UUID `version`. New writes use `PUT /api/v1/country-marks/:code` with `{"years":[]}` or `{"years":[2019,2024]}`. Valid years are integers from 1 through the current UTC year. An empty array keeps the country visited. Creation omits the precondition. Updates and deletes send the latest quoted version in `If-Match`. A stale version or duplicate creation yields 412. A successful PUT returns the new version and ETag. DELETE returns 204. The legacy scalar `year` mirrors the latest year and is absent on undated responses. Legacy writes with `{}` or `{"year":2024}` and unversioned deletes cannot overwrite a multi-year mark.

Writes for one code run in order, coalescing queued edits. Distinct codes save independently. The editor displays pending changes immediately. After a failed request it rereads the marks to distinguish a lost acknowledgment from a concurrent edit or a retryable failure. Session changes discard the editor state. The personal timeline uses a union of marks and journey start years per country and counts each continent once. Unknown years never generate synthetic dates or photos. The demo retains its photographic timeline.

### Two-device check

Use synthetic data. Start with a blank tester account and time the first five marks from sign-in. Choose Poland, Italy, France, Japan and Brazil. Add 2019 and 2024 to Italy and 2024 to Japan. Reload on a second device. All time should show five countries and three continents, 2019 one and one, and 2024 two and two. Remove Italy’s years and verify it remains amber. Remove its mark and verify four countries remain. Check that another account cannot see or change the entries. Repeat with WebGL disabled.

After registration and verification, sign in as tester A. Run this request once in the signed-in browser console, then reload the atlas.

```js
await fetch('/api/v1/trips', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: 'Lake Como',
    startDate: '2025-06-07',
    stops: [
      { name: 'Como', countryCode: 'ITA', position: [9.08, 45.81] },
      { name: 'Bellagio', countryCode: 'ITA', position: [9.26, 45.98] },
    ],
  }),
}).then(response => response.json())
```

Sign in again on a desktop and a phone. Confirm the same trip and stop order. Sign in as tester B in a separate session. The list must exclude A's entry and direct read, update and deletion of that trip must return 404. Repeat the two-account checks in `server/api.test.ts` for every new operation.
