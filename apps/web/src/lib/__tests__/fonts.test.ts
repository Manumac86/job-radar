import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { switzerFaces, switzerFileFor, switzerFontFaceCss } from "../fonts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const dataDir = () => {
  const d = mkdtempSync(join(tmpdir(), "job-radar-fonts-"));
  dirs.push(d);
  return d;
};

describe("local Switzer fonts (redesign D7)", () => {
  it("uses no Switzer face when the fonts folder is missing", () => {
    const d = dataDir();
    expect(switzerFaces(d)).toEqual([]);
    expect(switzerFontFaceCss(switzerFaces(d))).toBe("");
    expect(switzerFileFor(d, "Switzer-Variable.woff2")).toBeNull();
  });

  it("declares and serves the files the owner put in the folder", () => {
    const d = dataDir();
    mkdirSync(join(d, "fonts"));
    writeFileSync(join(d, "fonts", "Switzer-Variable.woff2"), "x");
    expect(switzerFaces(d)).toEqual(["normal"]);
    expect(switzerFontFaceCss(["normal"])).toContain(
      'src:url("/local-fonts/Switzer-Variable.woff2")',
    );
    expect(switzerFileFor(d, "Switzer-Variable.woff2")).toBe(
      join(d, "fonts", "Switzer-Variable.woff2"),
    );
  });

  it("serves nothing but the known file names", () => {
    const d = dataDir();
    mkdirSync(join(d, "fonts"));
    writeFileSync(join(d, "fonts", "secret.txt"), "x");
    expect(switzerFileFor(d, "secret.txt")).toBeNull();
    expect(switzerFileFor(d, "../profile/cv.md")).toBeNull();
  });
});
