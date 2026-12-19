// The Job Radar app icon (app-icon change, design D1–D3; DESIGN.md "Radar mark" and "App icon").
//
// One geometry for every icon file: the radar mark (rings, crosshair ticks, a sweep and one
// vermilion object) in chalk on the night-sky tile of the sidebar rail. It renders to RGBA pixels
// with signed-distance antialiasing, and encodes PNG, ICO and SVG with no dependency beyond
// node:zlib. `scripts/app-icon.ts` writes the committed files; edit this module, then run
// `pnpm icons`.
import { deflateSync, inflateSync } from "node:zlib";

/** DESIGN.md tokens: rail-sky, chalk-ink, flashlight-night (the rail uses the night accent). */
export const COLORS = { tile: "#0a1021", chalk: "#f2f2e9", object: "#ff4d2e" } as const;

/** Where the icon is shown: each has its own tile (design D3). */
export type Surface = "favicon" | "apple" | "macos";
/** Full detail from 64 px up; the small level keeps the mark legible at 16 to 48 px (D2). */
export type Level = "full" | "small";

export function levelFor(px: number): Level {
  return px <= 48 ? "small" : "full";
}

type Shape =
  | { kind: "rect"; x0: number; y0: number; x1: number; y1: number; r: number }
  | { kind: "disc"; cx: number; cy: number; r: number }
  | { kind: "ring"; cx: number; cy: number; r: number; w: number }
  | { kind: "line"; ax: number; ay: number; bx: number; by: number; w: number };

/** One drawn shape in unit coordinates (the canvas is 0..1 on both axes). */
export interface Layer {
  shape: Shape;
  color: string;
  opacity: number;
}

interface Tile {
  /** Tile bounds and corner radius, in canvas units. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
  /** Canvas units per mark unit (the mark is drawn in a 24-unit box centred on the tile). */
  scale: number;
}

const TILES: Record<Surface, Tile> = {
  // Full bleed, square-ish corners as on every plate.
  favicon: { x0: 0, y0: 0, x1: 1, y1: 1, r: 0.125, scale: 1 / 24 },
  // Full square with no transparency: iOS applies its own mask.
  apple: { x0: 0, y0: 0, x1: 1, y1: 1, r: 0, scale: 0.8 / 24 },
  // Apple's icon grid: an 824 rounded square centred on a 1024 canvas.
  macos: {
    x0: 100 / 1024,
    y0: 100 / 1024,
    x1: 924 / 1024,
    y1: 924 / 1024,
    r: 185.4 / 1024,
    scale: 0.62 / 24,
  },
};

interface MarkPart {
  shape: Shape;
  color: keyof typeof COLORS;
  opacity: number;
}

/** The mark in its 24-unit box (as RadarMark in the sidebar), per level. */
function mark(level: Level): MarkPart[] {
  if (level === "small")
    return [
      { shape: { kind: "ring", cx: 12, cy: 12, r: 9.5, w: 2 }, color: "chalk", opacity: 0.9 },
      {
        shape: { kind: "line", ax: 12, ay: 12, bx: 17.9, by: 6.1, w: 2.2 },
        color: "chalk",
        opacity: 1,
      },
      { shape: { kind: "disc", cx: 16.2, cy: 8.6, r: 2.6 }, color: "object", opacity: 1 },
      { shape: { kind: "disc", cx: 12, cy: 12, r: 1.8 }, color: "chalk", opacity: 1 },
    ];
  const tick = (ax: number, ay: number, bx: number, by: number): MarkPart => ({
    shape: { kind: "line", ax, ay, bx, by, w: 0.7 },
    color: "chalk",
    opacity: 0.7,
  });
  return [
    { shape: { kind: "ring", cx: 12, cy: 12, r: 10, w: 0.7 }, color: "chalk", opacity: 0.9 },
    { shape: { kind: "ring", cx: 12, cy: 12, r: 6, w: 0.7 }, color: "chalk", opacity: 0.4 },
    tick(12, 1.5, 12, 4.5),
    tick(12, 19.5, 12, 22.5),
    tick(1.5, 12, 4.5, 12),
    tick(19.5, 12, 22.5, 12),
    {
      shape: { kind: "line", ax: 12, ay: 12, bx: 18.4, by: 5.6, w: 0.9 },
      color: "chalk",
      opacity: 1,
    },
    { shape: { kind: "disc", cx: 16.2, cy: 8.6, r: 1.5 }, color: "object", opacity: 1 },
    { shape: { kind: "disc", cx: 12, cy: 12, r: 0.9 }, color: "chalk", opacity: 1 },
  ];
}

/** Every layer of one icon, bottom first, in canvas units. */
export function iconLayers(surface: Surface, level: Level): Layer[] {
  const t = TILES[surface];
  const cx = (t.x0 + t.x1) / 2;
  const cy = (t.y0 + t.y1) / 2;
  const p = (v: number, c: number) => c + (v - 12) * t.scale;
  const s = (v: number) => v * t.scale;
  const place = (shape: Shape): Shape => {
    switch (shape.kind) {
      case "disc":
        return { kind: "disc", cx: p(shape.cx, cx), cy: p(shape.cy, cy), r: s(shape.r) };
      case "ring":
        return {
          kind: "ring",
          cx: p(shape.cx, cx),
          cy: p(shape.cy, cy),
          r: s(shape.r),
          w: s(shape.w),
        };
      case "line":
        return {
          kind: "line",
          ax: p(shape.ax, cx),
          ay: p(shape.ay, cy),
          bx: p(shape.bx, cx),
          by: p(shape.by, cy),
          w: s(shape.w),
        };
      case "rect":
        return shape;
    }
  };
  return [
    { shape: { kind: "rect", ...t }, color: COLORS.tile, opacity: 1 },
    ...mark(level).map((m) => ({
      shape: place(m.shape),
      color: COLORS[m.color],
      opacity: m.opacity,
    })),
  ];
}

/** Signed distance from (x, y) to the shape's edge, in canvas units (negative inside). */
function distance(shape: Shape, x: number, y: number): number {
  switch (shape.kind) {
    case "disc":
      return Math.hypot(x - shape.cx, y - shape.cy) - shape.r;
    case "ring":
      return Math.abs(Math.hypot(x - shape.cx, y - shape.cy) - shape.r) - shape.w / 2;
    case "line": {
      const dx = shape.bx - shape.ax;
      const dy = shape.by - shape.ay;
      const t = Math.max(
        0,
        Math.min(1, ((x - shape.ax) * dx + (y - shape.ay) * dy) / (dx * dx + dy * dy)),
      );
      return Math.hypot(x - shape.ax - t * dx, y - shape.ay - t * dy) - shape.w / 2;
    }
    case "rect": {
      const hx = (shape.x1 - shape.x0) / 2;
      const hy = (shape.y1 - shape.y0) / 2;
      const qx = Math.abs(x - (shape.x0 + hx)) - (hx - shape.r);
      const qy = Math.abs(y - (shape.y0 + hy)) - (hy - shape.r);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - shape.r;
    }
  }
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Straight-alpha RGBA pixels, row by row, `size` × `size`. */
export function renderRgba(size: number, surface: Surface, level = levelFor(size)): Uint8Array {
  const layers = iconLayers(surface, level).map((l) => ({ ...l, rgb: rgb(l.color) }));
  const out = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / size;
      const y = (py + 0.5) / size;
      // Premultiplied source-over, one layer at a time.
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (const l of layers) {
        const coverage = Math.min(1, Math.max(0, 0.5 - distance(l.shape, x, y) * size));
        const sa = coverage * l.opacity;
        if (sa === 0) continue;
        r = l.rgb[0] * sa + r * (1 - sa);
        g = l.rgb[1] * sa + g * (1 - sa);
        b = l.rgb[2] * sa + b * (1 - sa);
        a = sa + a * (1 - sa);
      }
      const i = (py * size + px) * 4;
      out[i] = a > 0 ? Math.round(r / a) : 0;
      out[i + 1] = a > 0 ? Math.round(g / a) : 0;
      out[i + 2] = a > 0 ? Math.round(b / a) : 0;
      out[i + 3] = Math.round(a * 255);
    }
  return out;
}

// --- PNG (8-bit RGBA, filter 0 on every row) ---

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const byte of buf) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

export function encodePng(size: number, rgba: Uint8Array): Buffer {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++)
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Decodes an 8-bit RGBA, non-interlaced PNG: the ones this module writes, and the ones iconutil
 * re-encodes inside the .icns (with every row filter). Refuses anything else.
 */
export function decodePng(png: Buffer): { width: number; height: number; rgba: Uint8Array } {
  if (!png.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error("not a PNG");
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  for (let off = 8; off < png.length;) {
    const len = png.readUInt32BE(off);
    const type = png.toString("ascii", off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0)
        throw new Error("only 8-bit RGBA, non-interlaced PNGs");
    } else if (type === "IDAT") idat.push(data);
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const rgba = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? (rgba[y * stride + x - 4] ?? 0) : 0;
      const up = y > 0 ? (rgba[(y - 1) * stride + x] ?? 0) : 0;
      const upLeft = x >= 4 && y > 0 ? (rgba[(y - 1) * stride + x - 4] ?? 0) : 0;
      let predictor: number;
      if (filter === 0) predictor = 0;
      else if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      } else throw new Error(`unknown PNG row filter ${filter}`);
      rgba[y * stride + x] = ((row[x] ?? 0) + predictor) & 255;
    }
  }
  return { width, height, rgba };
}

// --- ICNS (as iconutil writes it: PNG entries plus an info entry) ---

/** Pixel size of each PNG entry type iconutil writes (D7: no 1x 16 or 32 px types). */
export const ICNS_TYPES: Record<string, number> = {
  ic11: 32, // 16@2x
  ic12: 64, // 32@2x
  ic07: 128,
  ic13: 256, // 128@2x
  ic08: 256,
  ic14: 512, // 256@2x
  ic09: 512,
  ic10: 1024, // 512@2x
};

export function decodeIcns(icns: Buffer): { type: string; data: Buffer }[] {
  if (icns.toString("ascii", 0, 4) !== "icns" || icns.readUInt32BE(4) !== icns.length)
    throw new Error("not an icns file");
  const out: { type: string; data: Buffer }[] = [];
  for (let off = 8; off < icns.length;) {
    const len = icns.readUInt32BE(off + 4);
    out.push({
      type: icns.toString("ascii", off, off + 4),
      data: icns.subarray(off + 8, off + len),
    });
    off += len;
  }
  return out;
}

// --- ICO (PNG entries) ---

export function encodeIco(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

export function decodeIco(ico: Buffer): { size: number; png: Buffer }[] {
  if (ico.readUInt16LE(0) !== 0 || ico.readUInt16LE(2) !== 1) throw new Error("not an ICO");
  const count = ico.readUInt16LE(4);
  const out: { size: number; png: Buffer }[] = [];
  for (let i = 0; i < count; i++) {
    const e = 6 + 16 * i;
    const len = ico.readUInt32LE(e + 8);
    const off = ico.readUInt32LE(e + 12);
    out.push({ size: ico[e] || 256, png: ico.subarray(off, off + len) });
  }
  return out;
}

// --- SVG (the favicon surface at the small level: browsers draw it at tab size) ---

export function iconSvg(): string {
  const n = (v: number) => String(Math.round(v * 100 * 100) / 100);
  const op = (o: number) => (o === 1 ? "" : ` opacity="${o}"`);
  const body = iconLayers("favicon", "small").map(({ shape: s, color, opacity }) => {
    switch (s.kind) {
      case "rect":
        return `<rect x="${n(s.x0)}" y="${n(s.y0)}" width="${n(s.x1 - s.x0)}" height="${n(s.y1 - s.y0)}" rx="${n(s.r)}" fill="${color}"${op(opacity)}/>`;
      case "disc":
        return `<circle cx="${n(s.cx)}" cy="${n(s.cy)}" r="${n(s.r)}" fill="${color}"${op(opacity)}/>`;
      case "ring":
        return `<circle cx="${n(s.cx)}" cy="${n(s.cy)}" r="${n(s.r)}" fill="none" stroke="${color}" stroke-width="${n(s.w)}"${op(opacity)}/>`;
      case "line":
        return `<line x1="${n(s.ax)}" y1="${n(s.ay)}" x2="${n(s.bx)}" y2="${n(s.by)}" stroke="${color}" stroke-width="${n(s.w)}" stroke-linecap="round"${op(opacity)}/>`;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body.join("")}</svg>\n`;
}

/**
 * The eight images of the macOS .iconset (D7): 16 to 512 pt at 2x, and 128 to 512 pt at 1x.
 * macOS 27 draws the 1x 16 and 32 px images inside a grey frame whatever they hold, while the same
 * pixels as 16@2x are drawn as they are. Without them, a 1x screen scales down the larger images.
 */
export const ICONSET: { name: string; px: number }[] = [16, 32, 128, 256, 512].flatMap((pt) => [
  ...(pt >= 128 ? [{ name: `icon_${pt}x${pt}.png`, px: pt }] : []),
  { name: `icon_${pt}x${pt}@2x.png`, px: pt * 2 },
]);

/** The favicon.ico sizes. */
export const FAVICON_SIZES = [16, 32, 48] as const;
/** The Apple touch icon size. */
export const APPLE_ICON_SIZE = 180;
