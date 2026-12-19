# Proposal

Ledger item: A-0047.

## Why

Job Radar has no icon of its own. Every page asks for a favicon, an Apple touch icon and a manifest, and gets 404 for each. As a result:

- the browser tab shows the browser's default icon;
- on the iPhone, Share → Add to Home Screen uses a screenshot of the page and the title of the current page;
- the macOS app shows Electron's default icon in the Dock, the Finder and its disk image.

Now that the owner uses Job Radar from the phone (remote-access), the home screen is where they open it.

## What Changes

- **One Job Radar icon**: the radar mark from `apps/web/DESIGN.md` (rings, crosshair ticks, a sweep and one vermilion object), drawn in chalk on the night-sky tile of the sidebar rail. Small sizes (16 to 48 px) use a simpler version of the mark, so it stays legible.
- **One source for every size**: a script in the repository draws every icon file from the same geometry and writes the files that are committed. It uses no new dependency and downloads nothing.
- **Web app**:
  - a favicon (`favicon.ico` and an SVG icon);
  - an Apple touch icon;
  - a web app manifest (name "Job Radar", opening on the dashboard of the same address, shown without the browser bar);
  - the home-screen name "Job Radar", whatever page it was added from.
  
  The web app serves all of them itself, through Next.js metadata files, so the Docker image and the macOS app's bundled server serve them too. There is no service worker and no new port.
- **macOS app**: the same icon in the Dock, the Finder, the app switcher and the disk image, instead of Electron's default.
- **Docs**:
  - `apps/web/DESIGN.md` describes the app icon;
  - `docs/remote-access.md` explains Add to Home Screen.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-dashboard`: new requirement "App icon in the browser". The web UI has its own icon and serves the favicon, icons and manifest itself, with no request to another host and no service worker.
- `remote-access`: new requirement "Home screen on the phone". Add to Home Screen offers the Job Radar icon and name. Opened from the icon, Job Radar opens on the same address and works as in Safari. Icon and manifest requests through a public tunnel are refused like every other request.
- `desktop-app`: new requirement "App icon". The macOS app shows the Job Radar icon in the Dock, the Finder, the app switcher and its disk image.

## Impact

- **Web** (`apps/web/src/app/`):
  - new metadata files: `favicon.ico`, `icon.svg`, `apple-icon.png` and `manifest.ts`;
  - `layout.tsx` gains the Apple web app title and the theme colours for the status bar.
- **Desktop** (`apps/desktop/`):
  - new `assets/icon.icns`;
  - `electron-builder.json` names it as the app icon;
  - `scripts/build-app.ts` checks that the built app carries it.
- **Scripts**:
  - new `scripts/lib/app-icon.ts` (geometry, PNG, ICO and SVG output) and its tests;
  - new `scripts/app-icon.ts` (writes the files, and on macOS builds the `.icns` with the system `iconutil`);
  - new root script `pnpm icons`.
- **Tests**:
  - Playwright for the links, the files, the manifest, the Funnel refusal and the absence of other hosts and service workers;
  - Vitest for the geometry and the file formats.
- **No change** to the database, the worker, the proxy logic, ports or dependencies.
- **Risk:** on macOS 26 and later, the system may show an icon that is not in Apple's new format smaller, on a grey rounded square. The design says how this is checked on the build Mac and what happens next.
