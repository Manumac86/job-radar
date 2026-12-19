# Design

## Context

See `proposal.md` for the motivation. What exists today:

- **Web:** `apps/web/src/app/` has no `favicon.ico`, `icon.*`, `apple-icon.*` or `manifest.*`, and there is no `apps/web/public/`. The Docker image (`docker/web.Dockerfile`) copies only the Next standalone server and `.next/static`, so a file placed in `public/` would 404 there.
- **The radar mark** exists only as an inline SVG component (`RadarMark` in `apps/web/src/components/app-sidebar.tsx`, 24-unit box, `currentColor` plus `--sidebar-primary`). `DESIGN.md` describes it: two rings, crosshair ticks, a sweep line and one vermilion object. The rail is the night sky in both themes and uses the night vermilion.
- **Desktop:** `apps/desktop/electron-builder.json` sets no `mac.icon`, so the build warns "application icon is not set" and ships Electron's icon. `apps/desktop/scripts/icons.ts` already draws the menu bar template PNGs with a small dependency-free PNG writer (supersampled coverage, `node:zlib`).
- **Proxy:** `apps/web/src/proxy.ts` has no matcher. It runs on every path and returns 403 for Funnel requests.
- **Build Mac:** macOS 27, with Command Line Tools only. `iconutil` is present; `actool` (Xcode's asset compiler) is not.

## Goals / Non-Goals

**Goals:**

- One geometry for every icon file. The files never drift apart, and a test proves the committed files match it.
- Icon files that the Next server serves on every way the app runs: `next start`, the Docker standalone image, and the macOS app's bundled server.

**Non-Goals:**

- The 192/512 px PNG icons that Android and Chrome want before offering "Install app". They can be added later without changing the specs.
- A Dock icon while running the desktop app unpackaged in development.
- Changing the menu bar template icons.
- macOS 26's new layered icon format (Icon Composer). See Risks.
- Offline use, caching, or anything a service worker would do.

## Decisions

### D1. One geometry in a script; the generated files are committed

`scripts/lib/app-icon.ts` defines the icon as a few primitives in a unit box: a tile, rings, ticks, a sweep and dots. From them it renders:

- **RGBA pixels:** supersampled coverage with alpha compositing, the same technique as the tray icons, now in colour;
- **PNG:** filter 0, written with `node:zlib`;
- **ICO:** a header with PNG entries;
- **SVG:** a string.

`scripts/app-icon.ts` (`pnpm icons`) writes the web files and an `.iconset` folder, then runs the system `iconutil` to build `apps/desktop/assets/icon.icns`. The outputs are committed, so `pnpm verify`, Docker and the desktop build never need to draw anything.

**Alternatives considered:**

| Alternative | Why not |
|---|---|
| Hand-drawn files per size | They drift apart. |
| Next `icon.tsx` / `apple-icon.tsx` with `ImageResponse` | Draws at build time but gives the desktop app no source for its `.icns`. |
| Rasterising one SVG with `sharp` or with Playwright | `sharp` is a new native dependency; Playwright is heavy for a one-off script. |

### D2. Two levels of detail

| Level | Used for | What it draws |
|---|---|---|
| Full | 64 px and above (Apple touch icon, macOS sizes from 128) | The whole `DESIGN.md` mark. |
| Small | 16 to 48 px (favicon, SVG icon, macOS 16 and 32 sizes) | Only the outer ring, the sweep, the vermilion object and the centre point, with heavier strokes. The inner ring and the ticks are dropped. |

**Alternative considered:** one drawing scaled down. At 16 px the two rings and the ticks merge into a grey smudge.

### D3. Colours and tiles

Every icon sits on an opaque night-sky tile (`rail-sky` `#0a1021`). The rings and sweep are in chalk (`#f2f2e9`, with the mark's ring opacities), and the object is the night vermilion (`flashlight-night` `#ff4d2e`). This repeats the rail, where the radar mark already lives. The opaque tile is what keeps the icon legible on light and dark browser tabs.

The tile depends on the surface:

| Surface | Tile |
|---|---|
| Favicon and SVG icon | Full-bleed tile with a small corner radius (square-ish, as `DESIGN.md` asks). |
| Apple touch icon (180 px) | Full square with no transparency. iOS applies its own mask and turns transparent pixels black. |
| macOS | Apple's icon grid: a 1024 canvas with an 824 rounded square centred in a transparent margin, so it sits with other Dock icons. |

**Alternative considered:** a transparent mark that recolours with `prefers-color-scheme` inside the SVG. The `.ico` and Safari's favicon handling cannot follow it, so the icon would vanish on one theme.

### D4. Served through Next.js metadata files

The files are `apps/web/src/app/favicon.ico`, `icon.svg`, `apple-icon.png` and `manifest.ts`. Next turns each into a route, adds the `<link>` tags to every page, and traces them into the standalone output. The Docker image and the desktop bundle therefore serve them with no copy step.

The manifest lists `/icon.svg` (`sizes: any`) and `/apple-icon.png` (180 px).

**Alternatives considered:**

| Alternative | Why not |
|---|---|
| `apps/web/public/` | 404 in Docker unless the Dockerfile changes too. |
| Hand-written route handlers | More code for the same result. |

### D5. Manifest and home-screen behaviour

The manifest sets:

- `name` and `short_name`: "Job Radar";
- `id`, `start_url` and `scope`: `/`;
- `display`: `standalone`;
- `background_color` and `theme_color`: `#0a1021`.

**Same address.** Every URL is relative, so it resolves against the address the manifest was loaded from. The home-screen app therefore opens on the tailnet name it was added from, or on 127.0.0.1 at the Mac. No address is written into a tracked file, so the owner's tailnet name stays out of the repository. "The address it was added from" (A-0047, criterion 3) is read as the same host. The app opens on the dashboard rather than on the page that happened to be open.

**Name.** `layout.tsx` adds `appleWebApp.title: "Job Radar"`. iOS takes the suggested name from `apple-mobile-web-app-title` before the page title, and the page title would be "Offers · Job Radar".

**Status bar.** The viewport gains `themeColor` for light (`plate-paper` `#f3f5f8`) and dark (`night-ground` `#0a1021`), so the status bar of the home-screen app matches the page. Like the app's default theme, it follows the system's colour scheme.

**Alternatives considered:**

| Alternative | Why not |
|---|---|
| No `start_url` | The app would reopen forever on whatever offer was on screen when it was added. |
| `display: browser` | It opens a plain Safari tab, with no app feel. iOS 26 also lets the owner switch "Open as Web App" off in the Add sheet. |

### D6. No service worker, no new listener

The icons and the manifest are routes of the same Next server on 127.0.0.1. Nothing registers a service worker. Because the proxy has no matcher, the Funnel refusal already covers the new paths, and a Playwright test pins it.

**Alternatives considered:**

| Alternative | Why not |
|---|---|
| A service worker that caches the pages so the home-screen app opens offline | Every page reads the live local database. A cached page would show stale offers as if they were current, and it would keep the app's data on the phone. The spec forbids it. |
| Serving the icons from a separate static file server or a CDN | It is a new listener or a third-party request, which the localhost rule and the spec forbid. The Next server already serves them. |

### D7. The macOS icon

The `.icns` holds eight images: 16, 32, 128, 256 and 512 pt at 2x, and 128, 256 and 512 pt at 1x. The 16@2x image (32 px) uses the small level. It has no 1x 16 or 32 px image. On macOS 27, those two were drawn inside a grey frame whatever they held: the small level, the full level, or a downscaled render. The same 32 px image used as 16@2x was drawn as it is. Without them, a 1x screen scales down the larger images, and nothing is framed (task 3.3). `electron-builder.json` gains `"mac": { "icon": "icon.icns" }`, resolved in `buildResources` (`assets`). The disk image's volume icon defaults to it. `extraResources` copies only `*.png` and `*.html` from `assets`, so the `.icns` is not duplicated into the app's resources.

After packaging, `scripts/build-app.ts` fails unless `Job Radar.app/Contents/Resources/icon.icns` exists and `Info.plist` names it as `CFBundleIconFile`.

**Alternatives considered:**

| Alternative | Why not |
|---|---|
| A 1024 PNG that electron-builder converts | Loses the small-size drawing. |
| An Icon Composer `.icon` file | Needs `actool` from a full Xcode install on the build Mac. |

### D8. A test keeps the committed files honest

`scripts/lib/app-icon.test.ts` checks the geometry and formats:

- colours sampled at known points of the full and small renders (tile, ring, object, transparent macOS margin);
- the ICO directory (16, 32 and 48);
- an SVG with no `href`, URL or external reference.

It then decodes the committed `apple-icon.png` and the PNGs inside `favicon.ico` (filter 0 only, which the writer guarantees), compares their pixels with a fresh render, and checks that `icon.svg` equals the generated string. For `icon.icns` it checks the `icns` header and that it is not empty.

**Alternative considered:** comparing PNG bytes. The bytes depend on the zlib version; the pixels do not.

## Risks / Trade-offs

| Risk | Mitigation |
|---|---|
| macOS 26 and later may show an icon that is not in the new format smaller, on a grey rounded square. | Draw on Apple's grid (D3), build the app and look at how this Mac (macOS 27) draws it. If it is framed, stop and show the owner a screenshot. The options then are to accept the frame, or to add an Icon Composer file, which needs full Xcode on the build Mac. **Found in task 3.3:** only the 1x 16 and 32 px images were framed. Leaving them out (D7) removed the frame at every size. |
| A home-screen icon is fixed when it is added. The owner's current shortcut, if any, keeps the screenshot. | `docs/remote-access.md` and the release notes say to remove it and add it again. |
| A browser keeps a cached favicon. | Gate 5 checks with a fresh browser profile. |
| In the home-screen app, links to other sites open in an in-app browser sheet. Telegram links open in Safari, not in the home-screen app (iOS sends no links into web apps). | Expected iOS behaviour. The guide says so. |
| The home-screen app has its own storage, so a theme chosen in Safari is not carried over. | Both default to the system theme. |
| The publish privacy scan reads binary files too, and random bytes in a PNG or `.icns` could match a short private term. | Run the publish check before committing. On a hit, move the drawing by a fraction of a unit and generate again. |

## Migration Plan

There is no data or schema change. The web icons appear after the next web build. The Dock icon appears after the next `pnpm desktop:build` and reinstall. Rollback is reverting the commit.

## Open Questions

- Should a later release add the 192/512 px PNG icons for Android and Chrome? Deferred: the owner uses an iPhone.
