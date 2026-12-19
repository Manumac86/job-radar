import { existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { normalizeCompany } from "@job-radar/core";
import { importCompanyFile, type Db } from "@job-radar/db";
import { loadCompanyFile } from "@job-radar/sources";
import { log } from "../log";

/**
 * The companies file is imported once into the company list, then renamed so it is not read
 * again (ats-target-companies D2). Returns the counts, or null when there is no file.
 */
export function importCompaniesFileOnce(
  db: Db,
  dataDir: string,
): { created: number; updated: number } | null {
  const file = join(dataDir, "profile", "companies.yaml");
  if (!existsSync(file)) return null;
  // An invalid file throws here and stays in place: the ATS runs then keep reading it and show
  // "companies.yaml is invalid…" in their log, as before (review of A-0059).
  const entries = loadCompanyFile(dataDir);
  if (!entries) return null;
  // Renamed before importing, so a file that cannot be renamed is never imported over the
  // owner's later edits on every start; renamed back if the import fails.
  const imported = join(dataDir, "profile", "companies.imported.yaml");
  renameSync(file, imported);
  try {
    const result = importCompanyFile(
      db,
      entries.map((e) => ({
        name: e.name,
        normalizedName: normalizeCompany(e.name),
        ats: e.ats,
        slug: e.slug,
        website: e.website ?? null,
        enabled: e.enabled,
        notes: e.notes ?? null,
      })),
    );
    log.info("companies file imported into the company list", result);
    return result;
  } catch (err) {
    renameSync(imported, file);
    throw err;
  }
}
