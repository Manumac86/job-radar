// Writes every Job Radar icon file from the one geometry in lib/app-icon.ts (app-icon change, D1).
// Run: pnpm icons. The outputs are committed; nothing draws icons at build time.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPLE_ICON_SIZE,
  encodeIco,
  encodePng,
  FAVICON_SIZES,
  ICONSET,
  iconSvg,
  renderRgba,
} from "./lib/app-icon.ts";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const webApp = join(repo, "apps", "web", "src", "app");
const desktopAssets = join(repo, "apps", "desktop", "assets");

const written: string[] = [];
function write(path: string, data: Buffer | string): void {
  writeFileSync(path, data);
  written.push(path.slice(repo.length + 1));
}

write(
  join(webApp, "favicon.ico"),
  encodeIco(
    FAVICON_SIZES.map((size) => ({ size, png: encodePng(size, renderRgba(size, "favicon")) })),
  ),
);
write(join(webApp, "icon.svg"), iconSvg());
write(
  join(webApp, "apple-icon.png"),
  encodePng(APPLE_ICON_SIZE, renderRgba(APPLE_ICON_SIZE, "apple")),
);

if (process.platform === "darwin") {
  // iconutil ships with macOS: it packs the ten iconset PNGs into one .icns (D7).
  const tmp = mkdtempSync(join(tmpdir(), "job-radar-icon-"));
  try {
    const iconset = join(tmp, "icon.iconset");
    mkdirSync(iconset);
    for (const { name, px } of ICONSET)
      writeFileSync(join(iconset, name), encodePng(px, renderRgba(px, "macos")));
    const icns = join(desktopAssets, "icon.icns");
    execFileSync("iconutil", ["-c", "icns", iconset, "-o", icns]);
    written.push(icns.slice(repo.length + 1));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
} else {
  console.warn("apps/desktop/assets/icon.icns not written: building it needs macOS (iconutil).");
}

console.log(`icons written:\n${written.map((p) => `  ${p}`).join("\n")}`);
