import { Router } from "express";
import { z } from "zod";
import type { WorkerContext } from "../context";
import { ImportError, importOffer } from "../ingest/import";
import { POST_ROLE_ACTIONS, previewPost, savePost } from "../ingest/post";
import { LlmCapReachedError, LlmUnavailableError } from "@job-radar/core";

const body = z
  .object({
    url: z.string().trim().min(8).max(2000),
    text: z.string().max(30_000).optional().nullable(),
    appliedAt: z.iso.datetime().optional().nullable(),
  })
  .strict();

const postText = z.string().trim().min(1).max(12_000);
const postLink = z.string().trim().max(2000).optional().nullable();

const previewBody = z.object({ text: postText, link: postLink }).strict();

const saveBody = z
  .object({
    text: postText,
    link: postLink,
    company: z
      .object({
        name: z.string().trim().min(1).max(120),
        website: z.string().trim().max(300).optional().nullable(),
      })
      .strict(),
    roles: z
      .array(
        z
          .object({
            title: z.string().trim().max(160),
            location: z.string().trim().max(160).optional().nullable(),
            applyUrl: z.string().trim().max(2000).optional().nullable(),
            action: z.enum(POST_ROLE_ACTIONS),
          })
          .strict(),
      )
      .max(10),
    addTarget: z.boolean(),
  })
  .strict();

export function importRoutes(ctx: WorkerContext): Router {
  const r = Router();
  /** Offers → "Add from link". One GET of a public page; nothing is sent to the site. */
  r.post("/offers/import", async (req, res) => {
    const parsed = body.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: "Invalid request" });
    try {
      const result = await importOffer(ctx, {
        url: parsed.data.url,
        text: parsed.data.text ?? null,
        appliedAt: parsed.data.appliedAt ? new Date(parsed.data.appliedAt) : null,
      });
      res.status(result.existed ? 200 : 201).json(result);
    } catch (err) {
      if (err instanceof ImportError) return void res.status(422).json({ error: err.message });
      throw err;
    }
  });
  /**
   * Offers → Add → "From a post" (linkedin-post-leads D1): the preview reads the pasted text
   * with one model call and saves nothing; the save stores the owner's edited preview. Neither
   * opens the post link.
   */
  r.post("/offers/post/preview", async (req, res) => {
    const parsed = previewBody.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: "Invalid request" });
    try {
      res.status(200).json(await previewPost(ctx, parsed.data));
    } catch (err) {
      if (err instanceof ImportError) return void res.status(422).json({ error: err.message });
      if (err instanceof LlmCapReachedError)
        return void res.status(429).json({ error: "The daily model budget is used up" });
      if (err instanceof LlmUnavailableError)
        return void res.status(503).json({ error: err.message });
      throw err;
    }
  });
  r.post("/offers/post/save", async (req, res) => {
    const parsed = saveBody.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: "Invalid request" });
    try {
      res.status(201).json(await savePost(ctx, parsed.data));
    } catch (err) {
      if (err instanceof ImportError) return void res.status(422).json({ error: err.message });
      throw err;
    }
  });
  return r;
}
