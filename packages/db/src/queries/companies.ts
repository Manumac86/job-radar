import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../client";
import {
  companies,
  companyAliases,
  companyEvents,
  companyResearch,
  contactLog,
  offers,
  outreachDrafts,
  people,
  type HiringField,
  type TargetMarket,
  type TargetStatus,
} from "../schema";

import type { DbOrTx } from "./timeline";
export type Company = typeof companies.$inferSelect;

/** Names compared for matching: the same folding as offer ingest (normalizeCompany). */
export type NormalizeName = (name: string) => string;

/** A company by normalized name or by any of its aliases (target-companies D5). */
export function findCompanyByName(db: DbOrTx, normalized: string): Company | undefined {
  const direct = db.select().from(companies).where(eq(companies.normalizedName, normalized)).get();
  if (direct) return direct;
  const alias = db
    .select({ id: companyAliases.companyId })
    .from(companyAliases)
    .where(eq(companyAliases.normalizedName, normalized))
    .get();
  return alias ? db.select().from(companies).where(eq(companies.id, alias.id)).get() : undefined;
}

export function addCompanyEvent(
  db: DbOrTx,
  input: { companyId: number; kind: string; message: string; data?: Record<string, unknown> },
) {
  db.insert(companyEvents)
    .values({ ...input, data: input.data ?? {} })
    .run();
}

export function companyHistory(db: Db, companyId: number) {
  return db
    .select()
    .from(companyEvents)
    .where(eq(companyEvents.companyId, companyId))
    .orderBy(desc(companyEvents.at), desc(companyEvents.id))
    .all();
}

export const TARGET_STATUS_LABELS: Record<TargetStatus, string> = {
  researching: "Researching",
  contacted: "Contacted",
  in_process: "In process",
  parked: "Parked",
};

/** A target company row of the list, with how many offers and open offers it has. */
export type TargetCompanyRow = Company & { offers: number; openOffers: number };

/** The target list (target-companies "Markets"), filtered by market and status, with counts. */
export function listTargetCompanies(
  db: Db,
  f: { market?: TargetMarket | "none"; status?: TargetStatus } = {},
): {
  rows: TargetCompanyRow[];
  byMarket: Record<string, number>;
  byStatus: Record<string, number>;
} {
  const all = db
    .select({
      company: companies,
      offers: sql<number>`(select count(*) from offers o where o.company_id = "companies"."id" and o.merged_into is null)`,
      openOffers: sql<number>`(select count(*) from offers o where o.company_id = "companies"."id" and o.merged_into is null and o.triage in ('new','shortlisted'))`,
    })
    .from(companies)
    .where(isNotNull(companies.targetStatus))
    .orderBy(desc(companies.fit), companies.name)
    .all()
    .map((r) => ({ ...r.company, offers: r.offers, openOffers: r.openOffers }));
  const byMarket: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const r of all) {
    // No market chosen yet is its own bucket, not "other" (review).
    const m = r.market ?? "none";
    byMarket[m] = (byMarket[m] ?? 0) + 1;
    const s = r.targetStatus ?? "researching";
    byStatus[s] = (byStatus[s] ?? 0) + 1;
  }
  const rows = all.filter(
    (r) =>
      (!f.market || (r.market ?? "none") === f.market) &&
      (!f.status || r.targetStatus === f.status),
  );
  return { rows, byMarket, byStatus };
}

/** Editable fields of a target company (target-companies "Company fields"). */
export type CompanyPatch = Partial<
  Pick<
    Company,
    | "website"
    | "careersUrl"
    | "ats"
    | "atsSlug"
    | "pollBoard"
    | "hqCountry"
    | "hqCity"
    | "sector"
    | "size"
    | "workMode"
    | "fit"
    | "fitReason"
    | "hiringRoute"
    | "remoteFromHome"
    | "sponsorship"
    | "relocation"
    | "hiringEvidence"
    | "note"
    | "market"
    | "targetStatus"
  >
>;

const HIRING: HiringField[] = ["hiringRoute", "remoteFromHome", "sponsorship", "relocation"];

/** Saves fields; status and hiring-value changes are written to the history (D8). */
export function updateCompany(db: Db, id: number, patch: CompanyPatch): Company {
  return db.transaction((tx) => {
    const before = tx.select().from(companies).where(eq(companies.id, id)).get();
    if (!before) throw new Error(`Company ${id} not found`);
    const after = tx
      .update(companies)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning()
      .get();
    if ("targetStatus" in patch && patch.targetStatus !== before.targetStatus)
      addCompanyEvent(tx, {
        companyId: id,
        kind: before.targetStatus ? "status" : "targeted",
        message: patch.targetStatus
          ? before.targetStatus
            ? `Status: ${TARGET_STATUS_LABELS[before.targetStatus]} → ${TARGET_STATUS_LABELS[patch.targetStatus]}`
            : `Became a target (${TARGET_STATUS_LABELS[patch.targetStatus]})`
          : "No longer a target",
        data: { from: before.targetStatus, to: patch.targetStatus ?? null },
      });
    for (const field of HIRING)
      if (field in patch && patch[field] !== before[field])
        addCompanyEvent(tx, {
          companyId: id,
          kind: "hiring",
          message: `${field}: ${before[field] ?? "to confirm"} → ${patch[field] ?? "to confirm"}`,
          data: { field, from: before[field], to: patch[field] ?? null },
        });
    return after;
  });
}

/**
 * Adds a target company, or makes an existing one (by name or alias) a target. A new target
 * starts as "researching" (target-companies "Adding companies").
 */
export function addTargetCompany(
  db: Db,
  input: { name: string; normalizedName: string; website?: string | null; market?: TargetMarket },
): { company: Company; created: boolean } {
  const existing = findCompanyByName(db, input.normalizedName);
  if (existing) {
    const company = existing.targetStatus
      ? existing
      : updateCompany(db, existing.id, {
          targetStatus: "researching",
          ...(input.market ? { market: input.market } : {}),
          ...(input.website && !existing.website ? { website: input.website } : {}),
        });
    return { company, created: false };
  }
  const created = db
    .insert(companies)
    .values({
      name: input.name.trim(),
      normalizedName: input.normalizedName,
      website: input.website ?? null,
      market: input.market ?? null,
    })
    .returning()
    .get();
  return { company: updateCompany(db, created.id, { targetStatus: "researching" }), created: true };
}

/** Status order (D6); parked is outside it and never changes automatically. */
const FORWARD: Partial<Record<TargetStatus, TargetStatus>> = {
  researching: "in_process",
  contacted: "in_process",
};

/** An application at a researching or contacted target moves it to in process (D6). */
export function advanceTargetOnApplication(db: DbOrTx, offerId: number): void {
  const offer = db
    .select({ companyId: offers.companyId })
    .from(offers)
    .where(eq(offers.id, offerId))
    .get();
  if (!offer?.companyId) return;
  const company = db.select().from(companies).where(eq(companies.id, offer.companyId)).get();
  const from = company?.targetStatus;
  const next = from ? FORWARD[from] : undefined;
  if (!company || !from || !next) return;
  db.update(companies)
    .set({ targetStatus: next, updatedAt: new Date() })
    .where(eq(companies.id, company.id))
    .run();
  addCompanyEvent(db, {
    companyId: company.id,
    kind: "status",
    message: `Status: ${TARGET_STATUS_LABELS[from]} → ${TARGET_STATUS_LABELS[next]} (applied to an offer)`,
    data: { from, to: next, offerId },
  });
}

/**
 * Merges one company into another (D5): offers, people, research, history and aliases move to
 * the kept company, the merged name becomes an alias, and empty fields of the kept company are
 * filled from the merged one. Each offer keeps the company name its source gave.
 */
export function mergeCompanies(db: Db, keepId: number, mergeId: number): Company {
  if (keepId === mergeId) throw new Error("Pick two different companies");
  return db.transaction((tx) => {
    const keep = tx.select().from(companies).where(eq(companies.id, keepId)).get();
    const merge = tx.select().from(companies).where(eq(companies.id, mergeId)).get();
    if (!keep || !merge) throw new Error("Company not found");
    tx.update(offers).set({ companyId: keepId }).where(eq(offers.companyId, mergeId)).run();
    tx.update(people).set({ companyId: keepId }).where(eq(people.companyId, mergeId)).run();
    tx.update(companyResearch)
      .set({ companyId: keepId })
      .where(eq(companyResearch.companyId, mergeId))
      .run();
    tx.update(companyEvents)
      .set({ companyId: keepId })
      .where(eq(companyEvents.companyId, mergeId))
      .run();
    tx.update(companyAliases)
      .set({ companyId: keepId })
      .where(eq(companyAliases.companyId, mergeId))
      .run();
    // Contacts and outreach drafts follow the company (company-people-outreach D3, D5).
    tx.update(contactLog).set({ companyId: keepId }).where(eq(contactLog.companyId, mergeId)).run();
    tx.update(outreachDrafts)
      .set({ companyId: keepId })
      .where(eq(outreachDrafts.companyId, mergeId))
      .run();
    const fill: CompanyPatch = {};
    const keys = Object.keys(merge) as (keyof Company)[];
    for (const k of keys) {
      if (
        [
          "id",
          "name",
          "normalizedName",
          "createdAt",
          "updatedAt",
          "meta",
          "hiringEvidence",
          // A board read describes that company's own board (ats-target-companies D5).
          "boardReadAt",
          "boardOpenRoles",
          "boardError",
        ].includes(k)
      )
        continue;
      if ((keep[k] === null || keep[k] === undefined) && merge[k] !== null)
        (fill as Record<string, unknown>)[k] = merge[k];
    }
    // Evidence follows its value: the merged record's evidence only for fields it filled.
    const evidence: Record<string, string> = { ...keep.hiringEvidence };
    for (const field of HIRING) {
      const e = merge.hiringEvidence[field];
      if (field in fill && e && !evidence[field]) evidence[field] = e;
    }
    tx.delete(companies).where(eq(companies.id, mergeId)).run();
    tx.insert(companyAliases)
      .values({ normalizedName: merge.normalizedName, companyId: keepId })
      .onConflictDoUpdate({ target: companyAliases.normalizedName, set: { companyId: keepId } })
      .run();
    const kept = tx
      .update(companies)
      .set({ ...fill, hiringEvidence: evidence, updatedAt: new Date() })
      .where(eq(companies.id, keepId))
      .returning()
      .get();
    addCompanyEvent(tx, {
      companyId: keepId,
      kind: "merge",
      message: `Merged ${merge.name} into ${keep.name}`,
      data: { merged: merge.name },
    });
    // Values the merge filled are changes like any other (D8).
    for (const field of HIRING)
      if (field in fill)
        addCompanyEvent(tx, {
          companyId: keepId,
          kind: "hiring",
          message: `${field}: to confirm → ${String(fill[field])} (from ${merge.name})`,
          data: { field, from: null, to: fill[field] },
        });
    if ("targetStatus" in fill && fill.targetStatus)
      addCompanyEvent(tx, {
        companyId: keepId,
        kind: "targeted",
        message: `Became a target (${TARGET_STATUS_LABELS[fill.targetStatus]}, from ${merge.name})`,
        data: { to: fill.targetStatus },
      });
    return kept;
  });
}

/** Companies matching any of these normalized names or aliases, for the paste preview (D7). */
export function companiesByNames(db: Db, normalized: string[]): Map<string, Company> {
  const out = new Map<string, Company>();
  if (!normalized.length) return out;
  for (const c of db
    .select()
    .from(companies)
    .where(inArray(companies.normalizedName, normalized))
    .all())
    out.set(c.normalizedName, c);
  const aliases = db
    .select({ name: companyAliases.normalizedName, id: companyAliases.companyId })
    .from(companyAliases)
    .where(inArray(companyAliases.normalizedName, normalized))
    .all();
  for (const a of aliases) {
    const c = db.select().from(companies).where(eq(companies.id, a.id)).get();
    if (c) out.set(a.name, c);
  }
  return out;
}

/** All companies for the merge picker, with what a merge would move (review: list it). */
export function companyChoices(
  db: Db,
): { id: number; name: string; target: boolean; offers: number; people: number }[] {
  return db
    .select({
      id: companies.id,
      name: companies.name,
      target: companies.targetStatus,
      offers: sql<number>`(select count(*) from offers o where o.company_id = "companies"."id" and o.merged_into is null)`,
      people: sql<number>`(select count(*) from people p where p.company_id = "companies"."id")`,
    })
    .from(companies)
    .orderBy(companies.name)
    .all()
    .map((c) => ({ ...c, target: c.target !== null }));
}

/** The people known at a company (contacts), for its detail. */
export function companyPeople(db: Db, companyId: number) {
  return db
    .select({ id: people.id, name: people.name, role: people.role, kind: people.kind })
    .from(people)
    .where(eq(people.companyId, companyId))
    .orderBy(people.name)
    .all();
}

/** The offers of a company, best first. */
export function companyOffers(db: Db, companyId: number) {
  return db
    .select({
      id: offers.id,
      title: offers.title,
      score: offers.score,
      scoreClass: offers.scoreClass,
      eligibility: offers.eligibility,
      triage: offers.triage,
    })
    .from(offers)
    .where(and(eq(offers.companyId, companyId), isNull(offers.mergedInto)))
    .orderBy(desc(offers.score))
    .all();
}

/** A company whose public board is polled (ats-target-companies D1). */
export interface BoardCompany {
  id: number;
  name: string;
  ats: "greenhouse" | "lever" | "ashby" | "workable";
  slug: string;
  website: string | null;
}

const POLLED = ["greenhouse", "lever", "ashby", "workable"] as const;

/** Companies with an ATS, a slug and polling on, targets or not. */
export function boardsToPoll(db: Db, ats?: BoardCompany["ats"]): BoardCompany[] {
  return db
    .select()
    .from(companies)
    .where(and(isNotNull(companies.atsSlug), eq(companies.pollBoard, true)))
    .all()
    .filter(
      (c): c is Company & { ats: BoardCompany["ats"]; atsSlug: string } =>
        (POLLED as readonly string[]).includes(c.ats ?? "") &&
        Boolean(c.atsSlug?.trim()) &&
        (!ats || c.ats === ats),
    )
    .map((c) => ({
      id: c.id,
      name: c.name,
      ats: c.ats,
      slug: c.atsSlug.trim(),
      website: c.website,
    }));
}

/** The latest read of a company's board (D5): when, how many open roles, the last error. */
export function recordBoardRead(
  db: Db,
  companyId: number,
  result: { openRoles: number | null; error: string | null; at?: Date },
): void {
  db.update(companies)
    .set({
      boardReadAt: result.at ?? new Date(),
      boardOpenRoles: result.openRoles,
      boardError: result.error,
    })
    .where(eq(companies.id, companyId))
    .run();
}

/** One entry of the old companies.yaml (ats-target-companies D2). */
export interface CompanyFileEntry {
  name: string;
  normalizedName: string;
  ats: "greenhouse" | "lever" | "ashby" | "workable";
  slug: string;
  website?: string | null;
  enabled: boolean;
  notes?: string | null;
}

/**
 * Imports the companies file once (D2): each entry becomes a company (or fills an existing one
 * found by name or alias) with its board and polling switch. Entries are not made targets.
 * Returns how many companies were created and updated.
 */
export function importCompanyFile(
  db: Db,
  entries: readonly CompanyFileEntry[],
): { created: number; updated: number } {
  let created = 0;
  let updated = 0;
  db.transaction((tx) => {
    for (const e of entries) {
      const existing = findCompanyByName(tx, e.normalizedName);
      if (existing) {
        tx.update(companies)
          .set({
            ats: e.ats,
            atsSlug: e.slug,
            pollBoard: e.enabled,
            website: existing.website ?? e.website ?? null,
            note: existing.note ?? e.notes ?? null,
            updatedAt: new Date(),
          })
          .where(eq(companies.id, existing.id))
          .run();
        updated++;
      } else {
        tx.insert(companies)
          .values({
            name: e.name.trim(),
            normalizedName: e.normalizedName,
            website: e.website ?? null,
            ats: e.ats,
            atsSlug: e.slug,
            pollBoard: e.enabled,
            note: e.notes ?? null,
          })
          .run();
        created++;
      }
    }
  });
  return { created, updated };
}
