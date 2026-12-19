// Story suggestions per offer (interview-story-bank D3): kept until the story bank or the
// offer's score changes; out-of-date rows are shown as such, never recomputed silently.
import { desc, eq } from "drizzle-orm";
import type { Db } from "../client";
import { scores, storySuggestions } from "../schema";

export type StorySuggestionRow = typeof storySuggestions.$inferSelect;

export function latestScoreId(db: Db, offerId: number): number | null {
  return (
    db
      .select({ id: scores.id })
      .from(scores)
      .where(eq(scores.offerId, offerId))
      .orderBy(desc(scores.createdAt), desc(scores.id))
      .get()?.id ?? null
  );
}

export function saveStorySuggestions(
  db: Db,
  input: {
    offerId: number;
    items: StorySuggestionRow["items"];
    bankHash: string;
    model: string | null;
  },
): StorySuggestionRow {
  const row = { ...input, scoreId: latestScoreId(db, input.offerId), createdAt: new Date() };
  return db
    .insert(storySuggestions)
    .values(row)
    .onConflictDoUpdate({ target: storySuggestions.offerId, set: row })
    .returning()
    .get();
}

/** The offer's suggestions and whether they are out of date against the bank and the score. */
export function storySuggestionsFor(
  db: Db,
  offerId: number,
  bankHash: string,
): { row: StorySuggestionRow; stale: boolean } | null {
  const row = db.select().from(storySuggestions).where(eq(storySuggestions.offerId, offerId)).get();
  if (!row) return null;
  return {
    row,
    stale: row.bankHash !== bankHash || row.scoreId !== latestScoreId(db, offerId),
  };
}
