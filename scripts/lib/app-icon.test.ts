import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  APPLE_ICON_SIZE,
  COLORS,
  decodeIcns,
  decodeIco,
  decodePng,
  encodeIco,
  encodePng,
  FAVICON_SIZES,
  ICNS_TYPES,
  ICONSET,
  iconSvg,
  levelFor,
  renderRgba,
  type Surface,
} from "./app-icon.ts";

function hex(c: string): number[] {
  const n = Number.parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The pixel under a point given in the mark's 24-unit box (design D3 scales). */
function pixelAt(rgba: Uint8Array, size: number, surface: Surface, mx: number, my: number) {
  const scale = { favicon: 1 / 24, apple: 0.8 / 24, macos: 0.62 / 24 }[surface];
  const px = Math.floor((0.5 + (mx - 12) * scale) * size);
  const py = Math.floor((0.5 + (my - 12) * scale) * size);
  const i = (py * size + px) * 4;
  return Array.from(rgba.subarray(i, i + 4));
}

const blend = (fg: string, bg: string, a: number) =>
  hex(fg).map((c, i) => Math.round(c * a + (hex(bg)[i] ?? 0) * (1 - a)));

/** A point on a ring at 225 degrees (down-left), clear of the ticks and the sweep. */
const onRing = (r: number): [number, number] => [12 - r * Math.SQRT1_2, 12 + r * Math.SQRT1_2];

// Rendering at 1024 px is CPU-bound: allow for a busy machine.
const SLOW = { timeout: 60_000 };

describe("app icon geometry (design D2, D3)", SLOW, () => {
  it("draws the mark in chalk and vermilion on the night-sky tile", () => {
    const size = 1024;
    const rgba = renderRgba(size, "apple");
    expect(Array.from(rgba.subarray(0, 4))).toEqual([...hex(COLORS.tile), 255]);
    const [rx, ry] = onRing(10);
    expect(pixelAt(rgba, size, "apple", rx, ry)).toEqual([
      ...blend(COLORS.chalk, COLORS.tile, 0.9),
      255,
    ]);
    expect(pixelAt(rgba, size, "apple", 16.2, 8.6)).toEqual([...hex(COLORS.object), 255]);
  });

  it("keeps the macOS margin transparent around Apple's 824 grid tile", () => {
    const size = 1024;
    const rgba = renderRgba(size, "macos");
    expect(rgba[3]).toBe(0); // top-left corner of the canvas
    const centre = (512 * size + 512) * 4;
    expect(rgba[centre + 3]).toBe(255);
    // Inside the tile's straight edge, clear of the mark: the tile colour.
    const edge = (512 * size + 110) * 4;
    expect(Array.from(rgba.subarray(edge, edge + 4))).toEqual([...hex(COLORS.tile), 255]);
  });

  it("drops the inner ring at small sizes and keeps it at full detail", () => {
    const [x, y] = onRing(6);
    const small = renderRgba(48, "favicon");
    expect(pixelAt(small, 48, "favicon", x, y)).toEqual([...hex(COLORS.tile), 255]);
    const full = renderRgba(1024, "favicon", "full");
    expect(pixelAt(full, 1024, "favicon", x, y)).toEqual([
      ...blend(COLORS.chalk, COLORS.tile, 0.4),
      255,
    ]);
  });

  it("chooses the small level up to 48 px", () => {
    expect([16, 32, 48, 64, 180].map(levelFor)).toEqual([
      "small",
      "small",
      "small",
      "full",
      "full",
    ]);
  });
});

describe("app icon files (design D1, D7)", () => {
  it("round-trips a PNG", () => {
    const rgba = renderRgba(32, "favicon");
    const decoded = decodePng(encodePng(32, rgba));
    expect(decoded.width).toBe(32);
    expect(decoded.height).toBe(32);
    expect(decoded.rgba).toEqual(rgba);
  });

  it("writes an ICO with PNG entries of 16, 32 and 48 px", () => {
    const ico = encodeIco(
      FAVICON_SIZES.map((size) => ({ size, png: encodePng(size, renderRgba(size, "favicon")) })),
    );
    const entries = decodeIco(ico);
    expect(entries.map((e) => e.size)).toEqual([16, 32, 48]);
    for (const e of entries) expect(decodePng(e.png).width).toBe(e.size);
  });

  it("writes an SVG that refers to nothing outside itself", () => {
    const svg = iconSvg();
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">')).toBe(
      true,
    );
    const body = svg.replace('xmlns="http://www.w3.org/2000/svg"', "");
    expect(body).not.toMatch(/href|url\(|https?:|<image|<script|<style/i);
    expect(svg).toContain(COLORS.tile);
    expect(svg).toContain(COLORS.object);
  });

  it("lists the eight macOS iconset images, with no 1x 16 or 32 px image", () => {
    expect(ICONSET.map((i) => i.px)).toEqual([32, 64, 128, 256, 256, 512, 512, 1024]);
    expect(ICONSET[0]?.name).toBe("icon_16x16@2x.png");
    expect(ICONSET.map((i) => i.name)).not.toContain("icon_16x16.png");
    expect(ICONSET.map((i) => i.name)).not.toContain("icon_32x32.png");
  });
});

describe("committed icon files match the geometry (design D8)", SLOW, () => {
  const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
  const webApp = join(repo, "apps", "web", "src", "app");
  const regenerate = "out of date: run `pnpm icons` and commit the result";

  it("apple-icon.png has the pixels of a fresh render", () => {
    const { width, rgba } = decodePng(readFileSync(join(webApp, "apple-icon.png")));
    expect(width).toBe(APPLE_ICON_SIZE);
    expect(
      Buffer.from(rgba).equals(Buffer.from(renderRgba(APPLE_ICON_SIZE, "apple"))),
      regenerate,
    ).toBe(true);
  });

  it("favicon.ico holds the 16, 32 and 48 px renders", () => {
    const entries = decodeIco(readFileSync(join(webApp, "favicon.ico")));
    expect(entries.map((e) => e.size)).toEqual([...FAVICON_SIZES]);
    for (const { size, png } of entries)
      expect(
        Buffer.from(decodePng(png).rgba).equals(Buffer.from(renderRgba(size, "favicon"))),
        regenerate,
      ).toBe(true);
  });

  it("icon.svg is the generated SVG", () => {
    expect(readFileSync(join(webApp, "icon.svg"), "utf8"), regenerate).toBe(iconSvg());
  });

  it("icon.icns holds the eight macOS renders and nothing at 1x 16 or 32 px", () => {
    const entries = decodeIcns(readFileSync(join(repo, "apps", "desktop", "assets", "icon.icns")));
    const images = entries.filter((e) => e.type !== "info");
    expect(images.map((e) => e.type).sort()).toEqual(Object.keys(ICNS_TYPES).sort());
    for (const { type, data } of images) {
      const px = ICNS_TYPES[type]!;
      const { width, rgba } = decodePng(data);
      expect(width, type).toBe(px);
      expect(
        Buffer.from(rgba).equals(Buffer.from(renderRgba(px, "macos"))),
        `${type} ${regenerate}`,
      ).toBe(true);
    }
  });
});
