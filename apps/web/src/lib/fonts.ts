import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * Switzer (ITF Free Font License, no redistribution) is never committed. When the owner puts
 * its files in the git-ignored `<data>/fonts/` folder, Job Radar serves them locally and uses
 * them before Inter; otherwise Inter, committed under the OFL, is the face (redesign D7).
 */
export const SWITZER_FILES = {
  normal: "Switzer-Variable.woff2",
  italic: "Switzer-VariableItalic.woff2",
} as const;

export type SwitzerStyle = keyof typeof SWITZER_FILES;

/** The local fonts folder inside the data folder. */
export function fontsDir(dataDir: string): string {
  return join(dataDir, "fonts");
}

/** Which Switzer files are present, by style; empty when the folder or the files are missing. */
export function switzerFaces(dataDir: string): SwitzerStyle[] {
  return (Object.keys(SWITZER_FILES) as SwitzerStyle[]).filter((style) =>
    existsSync(join(fontsDir(dataDir), SWITZER_FILES[style])),
  );
}

/** The @font-face rules for the Switzer files present, served from this app only. */
export function switzerFontFaceCss(faces: readonly SwitzerStyle[]): string {
  return faces
    .map(
      (style) =>
        `@font-face{font-family:"Switzer";src:url("/local-fonts/${SWITZER_FILES[style]}") format("woff2");font-weight:100 900;font-style:${style};font-display:swap}`,
    )
    .join("");
}

/** The file to serve for a request, or null for anything that is not a known Switzer file. */
export function switzerFileFor(dataDir: string, name: string): string | null {
  const known = Object.values(SWITZER_FILES) as string[];
  if (!known.includes(name)) return null;
  const path = join(fontsDir(dataDir), name);
  return existsSync(path) ? path : null;
}
