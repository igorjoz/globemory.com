# Globemory · Travel Journal Design Lab

Every journey leaves a trace.

Globemory is a frontend experiment in exploring a personal travel journal through geography, time and photography. Five full-screen designs share one fictional collection. No account, server API or API key is required.

![Design Lab](docs/screenshots/design-lab/1440x900.jpg)

## Local development

Use Node.js 22.12 or newer in the 22.x line and npm. The project was tested with Node.js 22.24.

```sh
npm ci
npm run dev
```

Open [the lab](http://localhost:5173/) or follow one of the direct links.

| Prototype | Starting scene | Desktop preview |
| --- | --- | --- |
| [Signature Atlas](https://globemory.com/signature-atlas) | A memory for the local calendar day | [Day](docs/screenshots/signature-atlas/1440x900.jpg) · [Blue hour](docs/screenshots/signature-atlas/1440x900-night.jpg) |
| [Modern Atlas](http://localhost:5173/modern-atlas) | The Amalfi coast | [View](docs/screenshots/modern-atlas/1440x900.jpg) |
| [Cinematic Earth](http://localhost:5173/cinematic-earth) | Into the fjords | [View](docs/screenshots/cinematic-earth/1440x900.jpg) |
| [Expedition Journal](http://localhost:5173/expedition-journal) | Dolomites at dawn | [View](docs/screenshots/expedition-journal/1440x900.jpg) |
| [Living Atlas](http://localhost:5173/living-atlas) | Letters from Como | [Day](docs/screenshots/living-atlas/1440x900.jpg) · [Night](docs/screenshots/living-atlas/1440x900-night.jpg) |

## Explore Signature Atlas

Open [Signature Atlas locally](http://localhost:5173/signature-atlas). Select the large print to enter a full-screen photo story. Escape returns focus to the print. Choose **Search** and try “Italy”, “Bellagio”, “2026-04” or a phrase from a note. Search and **Surprise me** use the visible journeys.

Choose **Italy** in the search results, open **Letters from Como**, then select **Bellagio**. The back buttons retrace the map views. Replay the current timeline, revisit a single country, or replay the stops of one journey. Open **Settings** for filters, color scales, projection, photo markers and lighting. Automatic lighting follows the device color scheme.

## Explore the original designs

- In [Living Atlas](http://localhost:5173/living-atlas), click the Varenna print. Scroll past the [cover photograph](docs/screenshots/living-atlas/story.jpg) for the [story](docs/screenshots/living-atlas/story-page.jpg), a route sketch and a keepsake. Select a stop to locate it, or press Escape to return to the print. The moon switches to blue hour and remembers the preference locally.
- In [Modern Atlas](http://localhost:5173/modern-atlas), choose **Positano, Italy** or the highlighted Italian coast. The [country chapter](docs/screenshots/modern-atlas/country.jpg) collects three journeys. Open **The Amalfi coast** and select a [numbered stop](docs/screenshots/modern-atlas/route.jpg). Each back button restores the previous view.
- Select a year to reveal its journeys. Modern Atlas and Signature Atlas also have a month slider. Use the small chevron to fold the timeline. On a phone, drag the panel grip up or down, swipe sideways between journeys or open the map controls with the layers button.

## Try a comparison

1. Open Modern Atlas, choose 2024 and select Single year. Filter by Italy.
2. Open the chapter and select a stop. Return to the globe, then use the design name in the header to change layouts without losing the selection.
3. Clear filters. Start Replay journeys, pause on a memory, change speed or jump to a year.
4. Open Album. Use arrow keys or a horizontal swipe, then open a photo's location. Journeys also provides a non-map route to each entry.

The heart on the lab saves a preferred design to localStorage. Trip hearts change favorites for the current exploration session. Returning to the lab starts a new session. All dates, activities and notes describe a fictional traveler. The album contains 54 locally optimized, individually credited photographs for 18 trips across 16 countries on four continents between 2017 and 2026.

## Verify the build

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The Playwright configuration starts Vite preview on port 4173 or reuses an existing preview there. Build first. Set `CHROMIUM_PATH` to use an existing compatible Chromium executable. The visual suite regenerates [the screenshots](docs/screenshots). To inspect the build manually run `npm run preview`. The [Caddy configuration](deploy/globemory.caddy) serves the lab and the five prototype routes. Missing files return HTTP 404. See [production releases](deploy/README.md). Use `npm run format` to apply Prettier.

## Regenerating relief

The processed assets are already included. The optional commands below are for changes to the cartography or sample routes. See [asset credits](ASSET_CREDITS.md) for the source data.

- Unpack Natural Earth Shaded Relief and Ocean Bottom in a directory with `SR_50M.tif` and `OB_50M.tif` at its root. Run `node scripts/build-relief.mjs /path/to/rasters` to rebuild both WebP pyramids.
- Run `node scripts/build-routes.mjs` to fetch missing Mapzen elevation tiles, shade them locally and write the 18 route sheets with their coordinate index. The default cache is `.cache/terrain`. Review the attribution when adding new regions.
- Run `npm run format`, `npm test` and `npm run build` after regenerating the assets.

## Implementation

React, strict TypeScript, Vite, Tailwind CSS, Motion, React Router, Lucide, MapLibre GL JS, Natural Earth, Vitest and Playwright. The UI, fonts, cartography and photos are local. WebGL2 enables map interaction. Without it the journal, timeline, album and filters stay available.

- [Implementation plan](IMPLEMENTATION_PLAN.md)
- [Design decisions](DESIGN_DECISIONS.md)
- [Architecture and API migration](ARCHITECTURE.md)
- [Prototype review and test evidence](PROTOTYPE_REVIEW.md)
- [Photo, map and font credits](ASSET_CREDITS.md)

Code is covered by the repository's MIT license. Photographs retain their individual terms. See [third-party notices](public/licenses).
