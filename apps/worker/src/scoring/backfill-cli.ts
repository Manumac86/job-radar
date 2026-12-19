// `pnpm --filter worker backfill:eligibility` (work-eligibility D6). Asks the running worker to
// start the backfill; when no worker answers on 127.0.0.1, marks the offers in the local
// database instead, and the worker scores them on its next sweep (at start or after midnight).
import { SCORING_VERSION } from "@job-radar/core";
import { outdatedScoreOfferIds, setScoreStatus, type Db } from "@job-radar/db";

export interface BackfillCliDeps {
  db: () => Db;
  workerUrl: string;
  fetch?: typeof fetch;
  print: (line: string) => void;
}

export async function runBackfillCli(
  deps: BackfillCliDeps,
): Promise<{ queued: number; error?: string }> {
  const doFetch = deps.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${deps.workerUrl}/scoring/backfill`, { method: "POST" });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const db = deps.db();
    const { applied, open } = outdatedScoreOfferIds(db, SCORING_VERSION);
    for (const id of [...applied, ...open]) setScoreStatus(db, id, "awaiting_score");
    deps.print(
      `Worker not reachable at ${deps.workerUrl} (${reason}). Marked ${applied.length + open.length} offers in the local database: ${applied.length} with an application, then ${open.length} open. The worker scores them when it starts.`,
    );
    return { queued: applied.length + open.length };
  }
  if (!res.ok) {
    // A worker answered: its database is live, so nothing is written behind its back.
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    const error = err.error ?? `HTTP ${res.status}`;
    deps.print(`The worker refused the rescore: ${error}`);
    return { queued: 0, error };
  }
  const body = (await res.json()) as { queued: number; applied: number; open: number };
  deps.print(
    `Worker queued ${body.queued} offers: ${body.applied} with an application, then ${body.open} open. Within the daily scoring cap; the rest continues tomorrow.`,
  );
  return { queued: body.queued };
}
