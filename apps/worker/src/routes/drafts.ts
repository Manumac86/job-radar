import { OUTREACH_AUDIENCES, listDrafts } from "@job-radar/db";
import { Router } from "express";
import { z } from "zod";
import type { WorkerContext } from "../context";
import { DraftError } from "../drafts/service";

const body = z
  .object({
    instruction: z.string().trim().max(500).optional().nullable(),
    cvVariantId: z.string().trim().max(40).optional().nullable(),
  })
  .strict();

export function draftRoutes(ctx: WorkerContext): Router {
  const r = Router();
  r.get("/offers/:id/drafts", (req, res) => {
    res.json(listDrafts(ctx.db, Number(req.params.id)));
  });
  /** Generate a draft, or regenerate with an instruction ("shorter, emphasize RAG"). */
  r.post("/offers/:id/drafts", async (req, res) => {
    if (!ctx.drafts) return void res.status(503).json({ error: "Drafting is not running" });
    const id = Number(req.params.id);
    const parsed = body.safeParse(req.body ?? {});
    if (!Number.isInteger(id) || !parsed.success) {
      return void res.status(400).json({ error: "Invalid request" });
    }
    try {
      const draft = await ctx.drafts.generate(id, {
        instruction: parsed.data.instruction || null,
        cvVariantId: parsed.data.cvVariantId || null,
      });
      res.status(201).json(draft);
    } catch (err) {
      if (err instanceof DraftError)
        return void res.status(err.status).json({ error: err.message });
      throw err;
    }
  });
  /** An outreach draft for a company, optionally about one of its offers (company-people-outreach). */
  r.post("/companies/:id/outreach-drafts", async (req, res) => {
    if (!ctx.drafts) return void res.status(503).json({ error: "Drafting is not running" });
    const id = Number(req.params.id);
    const parsed = outreachBody.safeParse(req.body ?? {});
    if (!Number.isInteger(id) || !parsed.success)
      return void res.status(400).json({ error: "Invalid request" });
    try {
      const draft = await ctx.drafts.generateOutreach(id, {
        audience: parsed.data.audience,
        offerId: parsed.data.offerId ?? null,
        instruction: parsed.data.instruction || null,
      });
      res.status(201).json(draft);
    } catch (err) {
      if (err instanceof DraftError)
        return void res.status(err.status).json({ error: err.message });
      throw err;
    }
  });
  return r;
}

/** Story suggestions for an offer: `?when=shortlist` keeps existing ones (interview-story-bank D3). */
export function storyRoutes(ctx: WorkerContext): Router {
  const r = Router();
  r.post("/offers/:id/stories", async (req, res) => {
    if (!ctx.drafts) return void res.status(503).json({ error: "Drafting is not running" });
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return void res.status(400).json({ error: "Invalid request" });
    try {
      const row = await ctx.drafts.suggestStoriesFor(id, {
        onlyIfMissing: req.query["when"] === "shortlist",
      });
      res.status(row ? 201 : 200).json({ suggestions: row?.items ?? null });
    } catch (err) {
      if (err instanceof DraftError)
        return void res.status(err.status).json({ error: err.message });
      throw err;
    }
  });
  return r;
}

/** CV checks (cv-checks D2–D5): `id` is "master" or a variant id. */
export function cvCheckRoutes(ctx: WorkerContext): Router {
  const r = Router();
  r.post("/profile/cv-check/:id", async (req, res) => {
    if (!ctx.drafts) return void res.status(503).json({ error: "Drafting is not running" });
    const id = String(req.params.id);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || id.length > 40)
      return void res.status(400).json({ error: "Invalid request" });
    try {
      const row = await ctx.drafts.checkCvDocument(id);
      res.status(201).json(row);
    } catch (err) {
      if (err instanceof DraftError)
        return void res.status(err.status).json({ error: err.message });
      throw err;
    }
  });
  return r;
}

const outreachBody = z
  .object({
    audience: z.enum(OUTREACH_AUDIENCES),
    offerId: z.number().int().positive().optional().nullable(),
    instruction: z.string().trim().max(500).optional().nullable(),
  })
  .strict();
