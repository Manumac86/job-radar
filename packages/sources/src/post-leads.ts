// Leads from a pasted hiring post (linkedin-post-leads D2–D4): the owner pastes the text of a
// "we are hiring" post. One model call reads it; the company and every title must appear in the
// post word for word. Job Radar never opens the post link and never makes a request to LinkedIn.
import { createHash } from "node:crypto";
import {
  UNTRUSTED_DATA_RULES,
  callStructured,
  foldText,
  normalizeTitle,
  wrapUntrusted,
  type LlmBudget,
  type LlmClient,
} from "@job-radar/core";
import { z } from "zod";
import { checkImportUrl, ImportError } from "./import-url";

export const MAX_POST_CHARS = 12_000;
export const MAX_POST_ROLES = 10;

export interface PostRole {
  title: string;
  /** Location or remote terms, as the post states them. */
  location: string | null;
  /** An application link found in the post text; never a LinkedIn link (D4). */
  applyUrl: string | null;
}

export interface PostExtraction {
  /** Null when the post names no company word for word. */
  company: { name: string; website: string | null } | null;
  roles: PostRole[];
  /** The post named roles at more than one company; only the first is kept. */
  otherCompanies: boolean;
}

const schema = z.object({
  company: z.string().max(120).nullable(),
  company_website: z.string().max(300).nullable(),
  other_companies: z.boolean(),
  roles: z
    .array(
      z.object({
        title: z.string().max(160),
        location: z.string().max(160).nullable(),
        apply_url: z.string().max(2000).nullable(),
      }),
    )
    .max(20),
});

/**
 * A fetch that follows redirects itself and refuses any hop to LinkedIn (D4): a short link in a
 * post can lead there, and Job Radar never makes a request to LinkedIn from a post.
 */
export function withoutLinkedIn(base: typeof fetch, maxRedirects = 5): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    let url = input instanceof Request ? input.url : String(input);
    for (let hop = 0; hop <= maxRedirects; hop++) {
      if (isLinkedInUrl(url))
        throw new ImportError("The link leads to LinkedIn, which Job Radar never opens");
      const res = await base(url, { ...init, redirect: "manual" });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!location) return res;
      url = new URL(location, url).toString();
    }
    throw new ImportError("The link redirects too many times");
  }) as typeof fetch;
}

/** True for any LinkedIn address, including lnkd.in short links (D4). */
export function isLinkedInUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return /(^|\.)linkedin\.com$/.test(host) || /(^|\.)lnkd\.in$/.test(host);
  } catch {
    return false;
  }
}

/**
 * True when the phrase appears in the post as whole words, ignoring case, curly quotes and
 * spacing (D2): "Meta" is not found in "metadata", nor "AI" in "said".
 */
export function wordsIn(phrase: string, post: string): boolean {
  const p = foldText(phrase);
  if (p.length < 2) return false;
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "u").test(
    foldText(post),
  );
}

/** The company website, only when the post states it and it is a public link (D2). */
function statedWebsite(raw: string | null, post: string): string | null {
  const site = raw?.trim();
  if (!site || !foldText(post).includes(foldText(site).replace(/^https?:\/\//, ""))) return null;
  try {
    return checkImportUrl(/^https?:\/\//i.test(site) ? site : `https://${site}`).toString();
  } catch {
    return null;
  }
}

/** The post link the owner gave, checked like an import link; stored, never fetched (D4). */
export function checkPostLink(raw: string | null | undefined): string | null {
  const link = raw?.trim();
  if (!link) return null;
  return checkImportUrl(link).toString();
}

/** An application link usable by "Add from its link": a public page that is not LinkedIn. */
function applyLink(raw: string | null, post: string): string | null {
  const link = raw?.trim();
  if (!link || isLinkedInUrl(link) || !post.includes(link)) return null;
  try {
    return checkImportUrl(link).toString();
  } catch {
    return null;
  }
}

/**
 * Reads a hiring post with one extraction call (D2). A company or a title not found in the post
 * word for word is dropped; so is a repeated title. Never fetches anything.
 */
export async function extractPostLeads(
  text: string,
  llm: { client: LlmClient; budget?: LlmBudget; model: string },
): Promise<PostExtraction> {
  const post = text.trim().slice(0, MAX_POST_CHARS);
  if (!post) throw new ImportError("Paste the text of the post");
  const res = await callStructured(
    { client: llm.client, budget: llm.budget },
    {
      kind: "extraction",
      model: llm.model,
      system: [
        "Read a social media post in which someone announces that a company is hiring.",
        "Return the hiring company's name exactly as written in the post (null if none), its website only if the post states it, and each role the post names: the title exactly as written, the location or remote terms if stated, and an application link only if one appears in the text.",
        "Set other_companies to true when the post names roles at more than one company; then return only the first company and its roles.",
        "Copy names and titles character for character. Do not invent roles, titles, locations or links.",
        UNTRUSTED_DATA_RULES,
      ].join("\n"),
      prompt: `${wrapUntrusted("post", post)}\n\nReturn the hiring post object.`,
      schema,
      schemaName: "hiring_post",
    },
  );
  const v = res.value;
  const company = v.company && wordsIn(v.company, post) ? v.company.trim() : null;
  const seen = new Set<string>();
  const roles: PostRole[] = [];
  for (const r of v.roles) {
    const title = r.title.trim();
    if (!title || !wordsIn(title, post)) continue;
    const key = foldText(title);
    if (seen.has(key)) continue;
    seen.add(key);
    roles.push({
      title,
      location: r.location?.trim() || null,
      applyUrl: applyLink(r.apply_url, post),
    });
    if (roles.length === MAX_POST_ROLES) break;
  }
  return {
    company: company ? { name: company, website: statedWebsite(v.company_website, post) } : null,
    roles,
    otherCompanies: v.other_companies,
  };
}

/**
 * The external id of an offer from a post (D3): the same post and title always give the same
 * id, so a second paste reuses the offer.
 */
export function postOfferExternalId(post: string, title: string): string {
  const sha = createHash("sha1").update(foldText(post)).digest("hex");
  return `post:${sha}:${normalizeTitle(title)}`;
}
