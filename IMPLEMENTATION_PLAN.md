# Implementation plan

The initial repository contained only an MIT license and a project heading. Build the client in English, with no server or publication step.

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
