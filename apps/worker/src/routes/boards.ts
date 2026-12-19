import { Router } from "express";
import { getCompany, recordBoardRead } from "@job-radar/db";
import {
  adapters,
  createPoliteFetcher,
  type AtsBoard,
  type AtsBoardKind,
} from "@job-radar/sources";
import type { WorkerContext } from "../context";

const BOARD_KINDS: readonly AtsBoardKind[] = ["greenhouse", "lever", "ashby", "workable"];

/**
 * "Check board" (ats-target-companies D3): one public request to a company's board through the
 * same adapter and polite fetcher as a run. It stores no offers and no run; it returns the
 * number of open roles or the error.
 */
export function boardRoutes(ctx: WorkerContext): Router {
  const r = Router();
  // One fetcher for every check, so repeated clicks keep the 1 s spacing (review of A-0059).
  const fetcher = createPoliteFetcher({
    minIntervalMs: 1000,
    ...(ctx.boardFetch ? { fetchImpl: ctx.boardFetch } : {}),
  });
  r.post("/companies/:id/check-board", async (req, res) => {
    const id = Number(req.params.id);
    const company = Number.isInteger(id) ? getCompany(ctx.db, id) : undefined;
    if (!company) return void res.status(404).json({ error: "Company not found" });
    const ats = company.ats as AtsBoardKind | null;
    if (!ats || !BOARD_KINDS.includes(ats) || !company.atsSlug)
      return void res.status(400).json({ error: "No supported board: set the ATS and its slug" });
    const adapter = adapters[ats];
    const profile = ctx.profile.get();
    if (!adapter || !profile)
      return void res.status(503).json({ error: "The worker is not ready to read boards" });
    const board: AtsBoard = {
      id,
      name: company.name,
      ats,
      slug: company.atsSlug,
      website: company.website,
    };
    let result: { openRoles: number | null; error: string | null } = {
      openRoles: null,
      error: null,
    };
    try {
      await adapter.fetchOffers({
        sourceId: ats,
        settings: {},
        preferences: profile.preferences,
        fetch: fetcher,
        log: () => {},
        dataDir: ctx.dataDir ?? "",
        now: () => new Date(),
        atsBoards: { list: () => [board], report: (_b, r2) => (result = r2) },
      });
    } catch (err) {
      // The board's own error (reported above) says more than "All 1 boards failed".
      if (!result.error)
        result = { openRoles: null, error: err instanceof Error ? err.message : String(err) };
    }
    // The check is a board read like any other: its status shows on the company (D5).
    recordBoardRead(ctx.db, id, result);
    res.json(result);
  });
  return r;
}
