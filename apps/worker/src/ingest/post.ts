// Leads from a pasted hiring post (linkedin-post-leads D1–D4): a preview that saves nothing, then
// a save of the owner's edited preview. The post link is stored for reference only; Job Radar
// never opens it and never makes a request to LinkedIn.
import { normalizeCompany, normalizeTitle, type NormalizedOfferInput } from "@job-radar/core";
import {
  addCompanyEvent,
  addTargetCompany,
  findCompanyByName,
  findOfferByExternalId,
  findRecentDuplicate,
  upsertCompany,
  type TargetStatus,
} from "@job-radar/db";
import {
  ImportError,
  MANUAL_SOURCE_ID,
  checkPostLink,
  extractPostLeads,
  isLinkedInUrl,
  postOfferExternalId,
  createPoliteFetcher,
  withoutLinkedIn,
} from "@job-radar/sources";
import type { WorkerContext } from "../context";
import { log } from "../log";
import { importOffer, queueForScoring, storeManualOffer } from "./import";

const DUPLICATE_WINDOW_MS = 60 * 86_400_000;

export interface PostPreview {
  link: string | null;
  company: {
    name: string;
    website: string | null;
    /** The known company it matches, by name or alias; null when it is new. */
    known: { id: number; name: string; targetStatus: TargetStatus | null } | null;
  } | null;
  roles: {
    title: string;
    location: string | null;
    applyUrl: string | null;
    /** An offer Job Radar already has for this company and title. */
    knownOfferId: number | null;
  }[];
  /** The post named roles at more than one company; the preview shows the first. */
  otherCompanies: boolean;
}

/** The offer Job Radar already has for this post's role: same post, or same company and title. */
function knownOffer(
  ctx: WorkerContext,
  text: string,
  companyName: string,
  title: string,
  now: Date,
): number | null {
  const byId = findOfferByExternalId(ctx.db, postOfferExternalId(text, title));
  if (byId) return byId.id;
  const company = findCompanyByName(ctx.db, normalizeCompany(companyName));
  if (!company) return null;
  return (
    findRecentDuplicate(
      ctx.db,
      company.id,
      normalizeTitle(title),
      new Date(now.getTime() - DUPLICATE_WINDOW_MS),
    )?.id ?? null
  );
}

/** One extraction call, matched against known companies and offers. Saves nothing (D1). */
export async function previewPost(
  ctx: WorkerContext,
  input: { text: string; link?: string | null },
  now = new Date(),
): Promise<PostPreview> {
  const profile = ctx.profile.get();
  if (!profile) throw new ImportError("Profile is invalid; fix it in Settings first");
  if (!ctx.llm) throw new ImportError("Reading a post needs Claude, which is not running");
  const link = checkPostLink(input.link);
  const extraction = await extractPostLeads(input.text, {
    ...ctx.llm,
    model: profile.preferences.scoring.models.scoring,
  });
  const name = extraction.company?.name ?? null;
  const known = name ? findCompanyByName(ctx.db, normalizeCompany(name)) : undefined;
  return {
    link,
    company: extraction.company
      ? {
          ...extraction.company,
          known: known
            ? { id: known.id, name: known.name, targetStatus: known.targetStatus ?? null }
            : null,
        }
      : null,
    roles: extraction.roles.map((r) => ({
      ...r,
      knownOfferId: name ? knownOffer(ctx, input.text, name, r.title, now) : null,
    })),
    otherCompanies: extraction.otherCompanies,
  };
}

export const POST_ROLE_ACTIONS = ["offer", "link", "skip"] as const;
export type PostRoleAction = (typeof POST_ROLE_ACTIONS)[number];

export interface PostSaveRequest {
  text: string;
  link?: string | null;
  company: { name: string; website?: string | null };
  roles: {
    title: string;
    location?: string | null;
    applyUrl?: string | null;
    action: PostRoleAction;
  }[];
  /** "Add the company as a target": required when no role is saved. */
  addTarget: boolean;
}

export interface PostSaveResult {
  company: { id: number; name: string; targetStatus: TargetStatus | null };
  offers: { title: string; offerId: number; existed: boolean; via: "post" | "link" }[];
  /** Roles that could not be saved, e.g. an application link that could not be read. */
  errors: { title: string; error: string }[];
}

function webUrl(raw: string | null | undefined): string | null {
  const url = raw?.trim();
  if (!url) return null;
  const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try {
    return checkPostLink(full);
  } catch {
    return null;
  }
}

/** The offer a post role becomes: added by you, with the post as its description (D3). */
function postOffer(
  req: PostSaveRequest,
  link: string | null,
  role: PostSaveRequest["roles"][number],
): NormalizedOfferInput {
  const location = role.location?.trim() || undefined;
  return {
    sourceId: MANUAL_SOURCE_ID,
    externalId: postOfferExternalId(req.text, role.title),
    // The post link when given; a post pasted without one points to the role's application
    // link or the company's website, else to no page ("about:blank", whose links are hidden).
    sourceUrl: link ?? role.applyUrl ?? webUrl(req.company.website) ?? "about:blank",
    title: role.title.trim(),
    companyName: req.company.name.trim(),
    ...(location ? { location } : {}),
    description: req.text.trim(),
    applyMethod: "open manually",
    applyUrl: role.applyUrl ?? link ?? undefined,
    companyMeta: { via: "hiring post" },
    raw: { post: true },
  };
}

/**
 * Saves the edited preview (D1, D4): offers stored as added by you and queued for scoring
 * without the pre-filter, roles with "Add from its link" through the link import, the company
 * as a researching target when asked, and a "Hiring post" entry in its history. The post link
 * is never fetched; neither is any LinkedIn address.
 */
export async function savePost(
  ctx: WorkerContext,
  req: PostSaveRequest,
  deps: { fetchImpl?: typeof fetch; now?: Date } = {},
): Promise<PostSaveResult> {
  // "Add from its link" follows redirects itself and never reaches LinkedIn (D4).
  const fetcher = createPoliteFetcher({
    maxRetries: 1,
    timeoutMs: 20_000,
    fetchImpl: withoutLinkedIn(deps.fetchImpl ?? fetch),
  });
  const now = deps.now ?? new Date();
  const name = req.company.name.trim();
  if (!name) throw new ImportError("Say which company is hiring");
  if (!req.text.trim()) throw new ImportError("Paste the text of the post");
  const link = checkPostLink(req.link);
  const kept = req.roles.filter((r) => r.action !== "skip" && r.title.trim());
  if (!kept.length && !req.addTarget)
    throw new ImportError("Save at least one role, or add the company as a target");

  const offers: PostSaveResult["offers"] = [];
  const errors: PostSaveResult["errors"] = [];
  for (const role of kept) {
    if (role.action === "link") {
      if (!role.applyUrl || isLinkedInUrl(role.applyUrl)) {
        errors.push({ title: role.title, error: "This role has no link Job Radar can read" });
        continue;
      }
      try {
        const res = await importOffer(ctx, { url: role.applyUrl }, { fetcher, now });
        offers.push({ title: role.title, offerId: res.offerId, existed: res.existed, via: "link" });
      } catch (err) {
        errors.push({ title: role.title, error: err instanceof Error ? err.message : String(err) });
      }
      continue;
    }
    const { offerId, existed } = storeManualOffer(ctx, postOffer(req, link, role), now);
    queueForScoring(ctx, offerId);
    offers.push({ title: role.title, offerId, existed, via: "post" });
  }

  // With no role saved (every link import failed), the company is kept as a target, as the
  // option is required when no role is saved (target-companies spec).
  const addTarget = req.addTarget || offers.length === 0;
  const normalized = normalizeCompany(name);
  const company = addTarget
    ? addTargetCompany(ctx.db, {
        name,
        normalizedName: normalized,
        website: req.company.website ?? null,
      }).company
    : (findCompanyByName(ctx.db, normalized) ??
      upsertCompany(ctx.db, { name, normalizedName: normalized }));
  addCompanyEvent(ctx.db, {
    companyId: company.id,
    kind: "hiring_post",
    message: "Hiring post",
    data: { text: req.text.trim(), link, offerIds: offers.map((o) => o.offerId) },
  });
  log.info("hiring post saved", {
    companyId: company.id,
    offers: offers.length,
    target: addTarget,
  });
  return {
    company: { id: company.id, name: company.name, targetStatus: company.targetStatus ?? null },
    offers,
    errors,
  };
}
