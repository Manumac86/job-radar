import { Router } from "express";
import type { WorkerContext } from "../context";

export function scoringRoutes(ctx: WorkerContext): Router {
  const r = Router();
  r.get("/scoring/status", (_req, res) => {
    if (!ctx.scoring) return void res.status(503).json({ error: "Scoring is not running" });
    res.json(ctx.scoring.status());
  });
  r.post("/scoring/rescore-open", (_req, res) => {
    if (!ctx.scoring) return void res.status(503).json({ error: "Scoring is not running" });
    if (!ctx.profile.get())
      return void res.status(409).json({ error: "Profile is invalid; fix it first" });
    res.status(202).json({ queued: ctx.scoring.rescoreOpen() });
  });
  // "Rescore for eligibility" (work-eligibility D6): offers scored with an older version.
  r.post("/scoring/backfill", (_req, res) => {
    if (!ctx.scoring) return void res.status(503).json({ error: "Scoring is not running" });
    if (!ctx.profile.get())
      return void res.status(409).json({ error: "Profile is invalid; fix it first" });
    const { applied, open } = ctx.scoring.backfill();
    res.status(202).json({ queued: applied + open, applied, open });
  });
  r.post("/scoring/refresh-cv", (_req, res) => {
    if (!ctx.scoring) return void res.status(503).json({ error: "Scoring is not running" });
    if (!ctx.profile.get())
      return void res.status(409).json({ error: "Profile is invalid; fix it first" });
    res.status(202).json({ queued: ctx.scoring.refreshCvRecommendations() });
  });
  r.post("/offers/:id/score", (req, res) => {
    if (!ctx.scoring) return void res.status(503).json({ error: "Scoring is not running" });
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return void res.status(400).json({ error: "Invalid offer id" });
    const result = ctx.scoring.rescore(id);
    if (result === "missing") return void res.status(404).json({ error: "Offer not found" });
    if (result === "filtered")
      return void res
        .status(409)
        .json({ error: "Filtered offers are not scored; restore the offer first" });
    res.status(202).json({
      queued: result === "queued",
      pausedUntil: ctx.scoring.status().pausedUntil,
    });
  });
  return r;
}
