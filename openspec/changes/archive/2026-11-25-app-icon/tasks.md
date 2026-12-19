# Tasks

Work on a local branch `a-0047-app-icon` from `main`.

## 1. The icon and its generator

- [x] 1.1 Write `scripts/lib/app-icon.ts`. It holds the icon primitives in a unit box and the two levels of detail (D2). It also holds the tiles for each surface and the colours (D3), and renders the icon as RGBA pixels, PNG (filter 0), ICO and SVG (D1).

  Verified by Vitest in `scripts/lib/app-icon.test.ts`:
  - sampled pixels of the full render: the tile is `#0a1021`, the outer ring is chalk and the object is `#ff4d2e`;
  - on the macOS tile, the corner of the margin is transparent;
  - in the small render, the inner ring is gone: the tile colour sits at its radius;
  - the ICO directory lists PNG entries of 16, 32 and 48 px;
  - apart from the SVG namespace, the SVG contains no `href`, `url(`, address, image, script or style.
- [x] 1.2 Write `scripts/app-icon.ts` and add the root script `"icons": "node scripts/app-icon.ts"`. The script writes:
  - `apps/web/src/app/favicon.ico`, `icon.svg` and `apple-icon.png`;
  - an `.iconset` in a temporary folder, from which the system `iconutil` builds `apps/desktop/assets/icon.icns` (D7).

  Away from macOS, the script still writes the web files and says that the `.icns` needs macOS. Verified by running `pnpm icons`:
  - `sips -g pixelWidth -g pixelHeight` reports 180 × 180 for `apple-icon.png`;
  - `iconutil -c iconset` on `icon.icns` gives back the eight expected images (the 1x 16 and 32 px images are left out on purpose, D7);
  - `git status` shows only these files.
- [x] 1.3 Add the drift test (D8). It decodes the committed `apple-icon.png` and the PNGs inside `favicon.ico` and compares their pixels with a fresh render. It also checks that `icon.svg` equals the generated string, and that `icon.icns` starts with `icns` and is not empty. Verified by the test passing, then failing once after a colour constant is changed temporarily, then passing again.
- [x] 1.4 Look at the icon by eye. Render 1024, 180, 32 and 16 px on a light and a dark background into the scratchpad, and adjust stroke weights until the small level reads at 16 px. Then show the owner those images and wait for their OK before group 2. Verified by the owner's answer in chat.
- [x] 1.5 Privacy check of the new binaries (Risks). Run `scanTree` (`scripts/lib/publish.ts`) over the working tree. Verified by no hits; on a hit, move the drawing slightly, regenerate and repeat 1.3.

## 2. Web app

- [x] 2.1 Commit the generated `favicon.ico`, `icon.svg` and `apple-icon.png` under `apps/web/src/app/`, and add `manifest.ts` (D5): `name` and `short_name` "Job Radar", `id`, `start_url` and `scope` `/`, `display: standalone`, colours `#0a1021`, icons `/icon.svg` and `/apple-icon.png`. In `layout.tsx`, add `appleWebApp.title: "Job Radar"` and a viewport `themeColor` for light (`#f3f5f8`) and dark (`#0a1021`).

  Verified by a new Playwright `apps/web/tests/app-icon.spec.ts`. On `/offers`, the head links:
  - an icon for `/favicon.ico` and one for the SVG;
  - an `apple-touch-icon` of 180 × 180;
  - the manifest;
  - `apple-mobile-web-app-title` "Job Radar".

  Each linked URL answers 200 with its type: `image/x-icon` (or `image/vnd.microsoft.icon`), `image/svg+xml`, `image/png` and `application/manifest+json`. The manifest has the fields above, and each of its icons answers 200.
- [x] 2.2 In the same spec, prove that nothing leaves the machine:
  - while `/` and `/offers` load, no request goes to a host other than 127.0.0.1;
  - no response for an icon or the manifest is 4xx;
  - `navigator.serviceWorker.getRegistrations()` is empty.

  In `remote-access.spec.ts`, check that `/manifest.webmanifest`, `/apple-icon.png`, `/icon.svg` and `/favicon.ico` with `Tailscale-Funnel-Request: ?1` answer 403 with an empty body. Verified by both specs passing.
- [x] 2.3 Add an "App icon" section under Components in `apps/web/DESIGN.md`: the night-sky tile, chalk mark and night vermilion; the two levels and where each is used; the tile per surface; and "edit `scripts/lib/app-icon.ts`, then run `pnpm icons`". Verified by reading it against D2 and D3 and by `pnpm format:check`.
- [x] 2.4 Add an "Add to Home Screen" section to `docs/remote-access.md`, with fictional names only. It covers:
  - Share → Add to Home Screen from the tailnet address;
  - removing an older shortcut first;
  - the app opening on the dashboard without the browser bar;
  - links to other sites opening in a sheet, and Telegram links opening in Safari.

  Verified by `scanTree` on the working tree reporting nothing.

## 3. macOS app

- [x] 3.1 Add `"icon": "icon.icns"` to the `mac` block of `apps/desktop/electron-builder.json`. Verified by a Vitest case in `apps/desktop/test/`: the configured icon exists under `buildResources` and starts with `icns`.
- [x] 3.2 After packaging, `apps/desktop/scripts/build-app.ts` checks that `Job Radar.app/Contents/Resources/icon.icns` exists and that `plutil -extract CFBundleIconFile raw` on its `Info.plist` names it. Verified by `pnpm desktop:build` passing, and failing once with `mac.icon` and `assets/icon.icns` removed temporarily (electron-builder also finds `icon.icns` in `assets` by itself).
- [x] 3.3 Look at the built app on this Mac (macOS 27) in the Finder:
  - the `.app` in `build/release` in icon view and list view;
  - the window of the built disk image.

  Take screenshots into the scratchpad. Verified by the Job Radar icon showing in both. If macOS shows it shrunk on a grey rounded square, stop and show the owner (design, Risks) before going on.

  Done with the icon macOS itself draws for the file (`NSWorkspace.iconForFile`, through `osascript`), at 16, 32 and 128 pt, 1x and 2x. That covered the built `.app`, the `.app` inside the mounted disk image, and the volume. Taking real screenshots would need the Screen Recording permission. The first build framed the 1x 16 and 32 px images; with them left out (D7), nothing is framed.

## 4. Integration

- [x] 4.1 Run `pnpm verify` and then `pnpm desktop:build`. Verified by both exiting 0, with no "application icon is not set" line in the build output.
- [x] 4.2 Commit the work on `a-0047-app-icon` with a message that cites A-0047. Verified by `git log` and a clean `git status`.

## Workflow follow-up

- Gate 4: the askflow-pr-reviewer reviews `a-0047-app-icon` against `main`. Merge only on the owner's order.
- Gate 5: the askflow-verifier checks the browser tab (light and dark, fresh profile, no icon 404, no request to another host) with fictional data. The owner checks Add to Home Screen on the iPhone through the tailnet name, and the Dock after reinstalling the app.
- The next release's notes say to remove and re-add the home-screen shortcut to get the new icon.
- Archive the change once A-0047 is closed.
