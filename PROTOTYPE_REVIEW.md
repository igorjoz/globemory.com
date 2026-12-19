# Prototype review

## Evidence

Playwright ran against Vite's production preview with headless Chromium and software WebGL. Each row links to actual captures of the same view at four CSS viewport sizes. The lab uses full-page capture. The prototypes use viewport capture.

| Direction | 1920 × 1080 | 1440 × 900 | 768 × 1024 | 390 × 844 |
| --- | --- | --- | --- | --- |
| Design Lab | [Desktop](docs/screenshots/design-lab/1920x1080.jpg) | [Laptop](docs/screenshots/design-lab/1440x900.jpg) | [Tablet](docs/screenshots/design-lab/768x1024.jpg) | [Phone](docs/screenshots/design-lab/390x844.jpg) |
| Signature Atlas | [Desktop](docs/screenshots/signature-atlas/1920x1080.jpg) | [Laptop](docs/screenshots/signature-atlas/1440x900.jpg) | [Tablet](docs/screenshots/signature-atlas/768x1024.jpg) | [Phone](docs/screenshots/signature-atlas/390x844.jpg) |
| Modern Atlas | [Desktop](docs/screenshots/modern-atlas/1920x1080.jpg) | [Laptop](docs/screenshots/modern-atlas/1440x900.jpg) | [Tablet](docs/screenshots/modern-atlas/768x1024.jpg) | [Phone](docs/screenshots/modern-atlas/390x844.jpg) |
| Cinematic Earth | [Desktop](docs/screenshots/cinematic-earth/1920x1080.jpg) | [Laptop](docs/screenshots/cinematic-earth/1440x900.jpg) | [Tablet](docs/screenshots/cinematic-earth/768x1024.jpg) | [Phone](docs/screenshots/cinematic-earth/390x844.jpg) |
| Expedition Journal | [Desktop](docs/screenshots/expedition-journal/1920x1080.jpg) | [Laptop](docs/screenshots/expedition-journal/1440x900.jpg) | [Tablet](docs/screenshots/expedition-journal/768x1024.jpg) | [Phone](docs/screenshots/expedition-journal/390x844.jpg) |
| Living Atlas | [Desktop](docs/screenshots/living-atlas/1920x1080.jpg) | [Laptop](docs/screenshots/living-atlas/1440x900.jpg) | [Tablet](docs/screenshots/living-atlas/768x1024.jpg) | [Phone](docs/screenshots/living-atlas/390x844.jpg) |

Additional Signature Atlas views include [1280 × 800](docs/screenshots/signature-atlas/1280x800.jpg), [360 × 800](docs/screenshots/signature-atlas/360x800.jpg) and [blue hour](docs/screenshots/signature-atlas/1440x900-night.jpg).

The two earlier atlases were also checked at [1280 × 800 in Modern](docs/screenshots/modern-atlas/1280x800.jpg), [1280 × 800 in Living](docs/screenshots/living-atlas/1280x800.jpg), [360 × 800 in Modern](docs/screenshots/modern-atlas/360x800.jpg) and [360 × 800 in Living](docs/screenshots/living-atlas/360x800.jpg).

| View | Detail |
| --- | --- |
| Signature Atlas | [Search](docs/screenshots/signature-atlas/search.jpg) · [Italy](docs/screenshots/signature-atlas/country.jpg) · [Como](docs/screenshots/signature-atlas/journey.jpg) · [Replay](docs/screenshots/signature-atlas/replay.jpg) · [Photo story](docs/screenshots/signature-atlas/story.jpg) |
| Living Atlas | [Full-screen cover](docs/screenshots/living-atlas/story.jpg) · [Bellagio panorama](docs/screenshots/living-atlas/story-page.jpg) · [Mobile opening](docs/screenshots/living-atlas/mobile-story.jpg) · [Mobile route](docs/screenshots/living-atlas/mobile-route.jpg) |
| Modern Atlas | [Italy chapter](docs/screenshots/modern-atlas/country.jpg) · [Amalfi route](docs/screenshots/modern-atlas/route.jpg) · [Lofoten replay](docs/screenshots/modern-atlas/replay.jpg) · [Dolomites](docs/screenshots/modern-atlas/dolomites.jpg) · [Month selection](docs/screenshots/modern-atlas/months.jpg) |

Additional views include [Living Atlas at night](docs/screenshots/living-atlas/1440x900-night.jpg), [paused replay](docs/screenshots/cinematic-earth/replay.jpg), [a chapter](docs/screenshots/expedition-journal/chapter.jpg) and [the album](docs/screenshots/expedition-journal/album.jpg).

## Signature Atlas checks

The expanded suite includes 17 unit tests and 22 Chromium scenarios. The Signature Atlas checks follow a search for Italy into the Como journey and Bellagio, open the place album and full-screen story, then retrace the selections. Other checks cover replay scope, month cutoffs, automatic lighting, saved marker visibility, keyboard navigation and a mobile journal without WebGL.

The first close-up placed the edge of the relief under the story. The desktop map now ends before the text column. At 740 × 360 the landscape panel uses a compact side-by-side print and title. The 1440 × 900 software WebGL run reached the map in about 4 seconds. Production load times will vary with device and connection.

## Original four-design benchmark

The production build completed successfully. All 12 original Vitest cases passed. Playwright passed 17 scenarios in 4.5 minutes and an additional test covering every mobile story in a separate run. A direct click on Italy on the globe opened the country chapter and its Dolomites route. The September 2025 view reported two revisited countries. No page exceptions, error-level console messages, broken image checks or horizontal page overflow were reported in the tested scenarios.

| 1440 × 900 map loading check | Elapsed time in the 17-scenario run |
| --- | --- |
| Modern Atlas | 3.35 s |
| Cinematic Earth | 3.52 s |
| Expedition Journal | 3.87 s |
| Living Atlas | 4.07 s |

## Visual iteration

A narrow-screen story initially centered a landscape inside a nearly empty dark frame. The opening now fills the viewport, chooses an image by the cropped width and preserves the full photograph further down the page. A separate 360 × 800 run opened all 18 stories, decoded each cover and three embedded pictures, and verified the three route markers, keepsake and horizontal extent with WebGL disabled.

The first route view made the Amalfi coast look angular at close range. Detailed local relief sheets now show Vesuvius and the peninsula. A separate pass around Como identified the inland lake plateau in the elevation data. Its water mask is approximate. At the world scale, projected prints originally vanished on narrow screens. They now form groups with counts that open into smaller groups on repeated clicks.

The initial phone capture truncated the date on the Living Atlas print while repeating it in the metadata row. The compact print now shows only its place name. On the first Expedition Journal capture the memory exceeded the available phone height by 6 pixels and the tablet height by 9 pixels. Reducing profile height and vertical padding recovered that space. The close-up map fades country fill as labels and route geometry take priority. The contact sheet now scrolls to the selected journey. At small sizes the original cinematic lights merged into a dense field, so their radius now scales down with zoom.

Rapid Escape input once reached the album before the native dialog became modal. Dialog setup now runs in a layout effect, and tests verify that the viewer is open before dismissing it. Closing the nested viewer returns to the story.

The test suite checks for horizontal overflow, broken images, page exceptions and error-level console messages. It also exercises local preference storage, design comparison, filtering across variants, color selection, time modes, replay controls, route details, globe dragging, projection switching, keyboard and touch gallery navigation, and the fallback with WebGL2 disabled. The original interaction suite uses reduced motion for repeatability. The atlas tests also exercise normal-motion camera and story transitions. The visual suite uses normal motion. There is no pixel-difference baseline. The screenshots were visually reviewed.

## Comparison

| Direction | Strength observed | Constraint |
| --- | --- | --- |
| Signature Atlas | Search opens a country, journey or place directly. The selected print connects the map to the full story. | The smaller phone panel needs a swipe or a tap on the grip to expose the full itinerary. |
| Modern Atlas | The fixed reading column leaves the map easy to scan. | Dense European markers still need zooming. |
| Cinematic Earth | The selected golden arc and glowing horizon make replay easy to follow. | Multiple connections add visual noise and overlap in Europe. |
| Expedition Journal | The elevation trace and stage images make the selected mountain trip legible at a glance. | Urban chapters use less of the available activity space. |
| Living Atlas | Cover thumbnails offer a fast way to jump between trips without remembering dates. | On small screens the strip takes space away from the globe. |

## Performance and scope

The initial desktop smoke pass measured about 4.2–5.1 seconds to map load for the first three prototypes. Living Atlas took 9.7 seconds while a second browser suite was running. These are elapsed local test times up to the disappearance of the map loading label, including browser and test scheduling overhead. They do not measure frame rate or real mobile performance. A later pass after disabling multisampling measured 3.4–4.9 seconds across the four views. Machine load varied between passes.

With WebGL disabled at 1440 × 900, the Living Atlas opening and return each spanned about 917 ms across ten sampled frames, including scheduling overhead. The print width moved from 458 through 1175 to 1439 CSS pixels and returned to 458. The reduced-motion path opens at full size.

During a 4.08 s sample around the Italy transition, Chromium delivered 11 animation frame intervals with software rendering. The main thread JavaScript heap changed from 15.2 MB to 23.7 MB. These two samples exclude GPU and worker memory. Software rendering was visibly slow and frame rate on hardware-accelerated devices remains unverified.

The production build reported around 363 kB for the initial JavaScript entry, 1.17 MB for the lazy explorer including MapLibre and 524 kB for its separately loaded worker, before HTTP compression. Vite warns about the large chunks. The country file occupies about 1.9 MiB. Regional detail adds about 568 KiB only after zooming in. Local photo assets occupy about 34 MiB. All 54 photos have a thumbnail and a medium version. Thirty have an additional large derivative. Commons limited further original downloads with HTTP 429. The other 24 photos remain available at up to 1280 px wide. The map directory occupies about 24 MiB. The browser requests individual raster tiles and the current route sheet as needed.

The journal uses illustrative routes between stops and selected intermediate waypoints. Distances, profiles and dates belong to the story. Images can come from different seasons or years. The 1:50m country layer and regional water and settlement subset support atlas browsing. Detailed street maps and surveyed trail tracks are outside this dataset. Country boundaries use Natural Earth with the regional edits listed in ASSET_CREDITS.md. Physical phones, Safari and Firefox remain untested.

## Next evaluation

Give the same travelers three tasks in every direction. Ask them to find a specific photo, revisit Italy in 2024 and pause replay on a memorable journey. Record time to first useful action, selection mistakes and which view they choose to revisit. Compare Signature Atlas with the four independent versions, paying particular attention to the discoverability of the month slider and the route details on a phone.

For production, prioritize a physical-device WebGL and memory profile, a scalable tile source for closer zooms, and real track imports with a clear separation between recorded and illustrative statistics.
