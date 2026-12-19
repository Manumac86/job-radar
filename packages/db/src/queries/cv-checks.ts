// The last check of each CV (cv-checks D4): kept until the owner checks again; a stored row
// whose input hash differs from the current one is out of date, never recomputed silently.
import { eq, inArray } from "drizzle-orm";
import type { Db } from "../client";
import { cvChecks, type CvCheckStored } from "../schema";

export type CvCheckRow = typeof cvChecks.$inferSelect;

export function saveCvCheck(
  db: Db,
  input: { documentId: string; inputHash: string; result: CvCheckStored; at?: Date },
): CvCheckRow {
  const row = {
    documentId: input.documentId,
    inputHash: input.inputHash,
    result: input.result,
    checkedAt: input.at ?? new Date(),
  };
  return db
    .insert(cvChecks)
    .values(row)
    .onConflictDoUpdate({ target: cvChecks.documentId, set: row })
    .returning()
    .get();
}

export function getCvCheck(db: Db, documentId: string): CvCheckRow | null {
  return db.select().from(cvChecks).where(eq(cvChecks.documentId, documentId)).get() ?? null;
}

/**
 * The stored checks of these documents with `outOfDate` against their current input hashes.
 * A document with no stored check is absent from the result.
 */
export function cvChecksFor(
  db: Db,
  currentHashes: Record<string, string>,
): Record<string, CvCheckRow & { outOfDate: boolean }> {
  const ids = Object.keys(currentHashes);
  if (!ids.length) return {};
  const out: Record<string, CvCheckRow & { outOfDate: boolean }> = {};
  for (const row of db.select().from(cvChecks).where(inArray(cvChecks.documentId, ids)).all())
    out[row.documentId] = { ...row, outOfDate: row.inputHash !== currentHashes[row.documentId] };
  return out;
}

/** Forgets a CV's check, e.g. when its variant is deleted. */
export function deleteCvCheck(db: Db, documentId: string): void {
  db.delete(cvChecks).where(eq(cvChecks.documentId, documentId)).run();
}
