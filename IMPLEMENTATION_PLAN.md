# Implementation plan

The initial repository contained only an MIT license and a project heading. The first milestone was an English-language, client-only prototype.

1. Scaffold a strict React/Vite SPA on Node 22. Load variable fonts locally. Store the preference on device and keep exploration state in the mounted router.
2. Verify a single MapLibre GL JS 6 renderer with Natural Earth polygons, globe and Mercator projections, geographic picking and camera motion in Chromium. Its [examples](https://maplibre.org/maplibre-gl-js/docs/examples/) cover projection changes, styling, lines and flight. Use a list fallback for devices without WebGL2.
3. Build a typed repository of fictional entries with credited, resized photographs. Derive time slices, routes, statistics and latest visits from one domain layer. Split crossings at the antimeridian.
4. Compose shared controls, memory reader, replay and album into four different layouts. Isolate the heavy renderer and gallery behind dynamic imports.
5. Finish the choice screen, comparison, theme switcher and local preference.
6. Verify all four layouts at four viewport sizes, collect screenshots, iterate and document findings. Check failure paths, reduced motion and resource cleanup.

Risks include map size on narrow screens, coarse coastlines at high zoom, licensing of external assets, software WebGL performance and focus management in nested views. Avoid external tile, font and photo requests at runtime.

## Second iteration

1. Give Living Atlas a photographic timeline, projected prints, blue hour, anniversary selection and a full-screen photo story with keepsakes.
2. Give Modern Atlas shaded cartography, geographic labels, a country index, reversible drill-down and month selection.
3. Share replay phases, camera snapshots, three mobile panel heights and accessible alternatives to map picking.
4. Verify the two atlases across six sizes and inspect the country, route, story, replay and night views. Recheck the other directions for regressions. See [prototype review](PROTOTYPE_REVIEW.md).

## Signature Atlas and release

1. Preserve all four layouts and add a fifth route, featured cover and comparison entry.
2. Share a capability matrix, map, camera stack, gallery, print, full-screen reader and timeline. Combine terrain and geographic text with a limited set of projected prints.
3. Connect the country chapter to journeys and individual places. Include local search, a daily memory, random discovery, lighting preferences and a marker switch.
4. Replay the visible history, the visits to a country or the stops of one journey. Restore the prior view on exit.
5. Exercise playback, month filters, reduced motion, phone layouts and WebGL fallback. Collect [visual evidence](PROTOTYPE_REVIEW.md).
6. Publish the build on the existing server using the [release procedure](deploy/README.md). Keep the previous release available for rollback.
