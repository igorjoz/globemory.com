# Serving Globemory

Caddy serves static files from `/var/www/globemory/current`. The main Caddyfile imports `/etc/caddy/globemory.caddy`. The routes `/atlas`, `/demo`, `/design-lab` and the five prototype routes resolve to the SPA entry with or without a trailing slash. The entry is revalidated on each visit. Vite's hashed assets are immutable. Photos and geographic assets have a one-hour cache lifetime.

## Release on the existing host

1. From the project root run `npm ci`, `npm test`, `npm run build` and `npm run e2e`. See the [development guide](../README.md) for Chromium setup. Use the same tested `dist` for the release.
2. Record the current symlink target. Create a fresh UTC timestamp directory under `/var/www/globemory/releases`. Copy the contents of `dist` and `ASSET_CREDITS.md` into that directory. Use readable files and traversable directories. Retain the previous build’s hashed chunks under `assets` so that open tabs can load deferred modules.
3. When routes change, back up the installed site snippet and install [globemory.caddy](globemory.caddy). Validate the complete configuration with `sudo -u caddy caddy validate --config /etc/caddy/Caddyfile` before `sudo systemctl reload caddy`. Restore the backup if validation or reload fails.
4. Create a temporary symlink beside `current` pointing to the release. Replace `current` atomically using `mv -Tf`. Leave the old release in place.
5. From the same checkout run `node scripts/verify-release.mjs`. It compares HTTPS responses to the local build and checks route handling, redirects and a missing asset. In Chromium, open the home page, choose **Explore demo**, open and close a story, then choose **Create my globe**. Verify that the atlas opens with no example trips and both previews work after reload.

## Rollback

Switch `current` back to the recorded release with the same symlink operation. Restore the saved site snippet if it changed, validate the full configuration and reload Caddy. Check the home page and the previous release’s direct links over HTTPS.
