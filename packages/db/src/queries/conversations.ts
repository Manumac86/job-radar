// Conversations with a human (conversations-and-reposts D1, D2) and repost suggestions and merges
// (D3, D4). Stages are never touched here.
import { likelySameRole } from "@job-radar/core";
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import type { Db } from "../client";
import {
  CLOSING_STAGES,
  applications,
  companyResearch,
  contactLog,
  conversationApplications,
  conversations,
  customStages,
  drafts,
  notifications,
  offerFeedback,
  offerLinks,
  offerPeople,
  offers,
  outreachDrafts,
  people,
  repostDecisions,
  storySuggestions,
  timelineEvents,
  type ConversationKind,
} from "../schema";

export type Conversation = typeof conversations.$inferSelect;
export type ConversationView = Conversation & {
  personName: string | null;
  applications: { id: number; title: string; company: string }[];
};

/** Logs one conversation, linked to one or more applications. */
export function createConversation(
  db: Db,
  input: {
    occurredOn: string;
    kind: ConversationKind;
    personId?: number | null;
    note?: string | null;
    applicationIds: number[];
  },
): Conversation {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurredOn)) throw new Error("Pick a date");
  const ids = [...new Set(input.applicationIds)];
  if (!ids.length) throw new Error("Link at least one application");
  return db.transaction((tx) => {
    const found = tx
      .select({ id: applications.id })
      .from(applications)
      .where(inArray(applications.id, ids))
      .all();
    if (found.length !== ids.length) throw new Error("Application not found");
    const c = tx
      .insert(conversations)
      .values({
        occurredOn: input.occurredOn,
        kind: input.kind,
        personId: input.personId ?? null,
        note: input.note?.trim() || null,
      })
      .returning()
      .get();
    for (const applicationId of ids)
      tx.insert(conversationApplications).values({ conversationId: c.id, applicationId }).run();
    return c;
  });
}

export function deleteConversation(db: Db, id: number): void {
  db.delete(conversations).where(eq(conversations.id, id)).run();
}

/** The conversations of an application, newest first, with every application each one covers. */
export function conversationsForApplication(db: Db, applicationId: number): ConversationView[] {
  const rows = db
    .select({ c: conversations, personName: people.name })
    .from(conversationApplications)
    .innerJoin(conversations, eq(conversations.id, conversationApplications.conversationId))
    .leftJoin(people, eq(people.id, conversations.personId))
    .where(eq(conversationApplications.applicationId, applicationId))
    .orderBy(sql`${conversations.occurredOn} desc`, sql`${conversations.id} desc`)
    .all();
  return rows.map((r) => ({
    ...r.c,
    personName: r.personName,
    applications: db
      .select({ id: applications.id, title: offers.title, company: offers.companyName })
      .from(conversationApplications)
      .innerJoin(applications, eq(applications.id, conversationApplications.applicationId))
      .innerJoin(offers, eq(offers.id, applications.offerId))
      .where(eq(conversationApplications.conversationId, r.c.id))
      .orderBy(asc(applications.id))
      .all(),
  }));
}

/** The other open applications at the same company, offered for linking (D1). */
export function openApplicationsAtSameCompany(
  db: Db,
  applicationId: number,
): { id: number; title: string }[] {
  const app = db
    .select({ companyId: offers.companyId })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .where(eq(applications.id, applicationId))
    .get();
  if (!app?.companyId) return [];
  const closing = new Set<string>([
    ...CLOSING_STAGES,
    ...db
      .select({ key: customStages.key })
      .from(customStages)
      .where(eq(customStages.isClosing, true))
      .all()
      .map((s) => s.key),
  ]);
  return db
    .select({ id: applications.id, title: offers.title, stage: applications.stage })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .where(and(eq(offers.companyId, app.companyId), ne(applications.id, applicationId)))
    .orderBy(asc(applications.id))
    .all()
    .filter((a) => !closing.has(a.stage))
    .map((a) => ({ id: a.id, title: a.title }));
}

/** Conversations whose day is in [from, to] (YYYY-MM-DD), for the weekly plan. */
export function conversationsBetween(db: Db, from: string, to: string): number {
  return (
    db
      .select({ n: sql<number>`count(*)` })
      .from(conversations)
      .where(sql`${conversations.occurredOn} >= ${from} and ${conversations.occurredOn} <= ${to}`)
      .get()?.n ?? 0
  );
}

// ---------- reposts (D3, D4) ----------

const REPOST_WINDOW_MS = 30 * 86_400_000;
const pair = (a: number, b: number) => (a < b ? [a, b] : [b, a]) as [number, number];

/** Offers at the same company that look like this one reposted, earliest first. */
export function repostCandidates(
  db: Db,
  offerId: number,
): { id: number; title: string; firstSeenAt: Date; sourceId: string }[] {
  const offer = db.select().from(offers).where(eq(offers.id, offerId)).get();
  if (!offer?.companyId || offer.mergedInto) return [];
  const mine = new Set(
    db
      .select({ s: offerLinks.sourceId, e: offerLinks.externalId })
      .from(offerLinks)
      .where(eq(offerLinks.offerId, offerId))
      .all()
      .map((l) => `${l.s}:${l.e}`),
  );
  const decided = new Set(
    db
      .select({ a: repostDecisions.offerA, b: repostDecisions.offerB })
      .from(repostDecisions)
      .all()
      .map((d) => `${d.a}:${d.b}`),
  );
  return db
    .select()
    .from(offers)
    .where(
      and(eq(offers.companyId, offer.companyId), ne(offers.id, offerId), isNull(offers.mergedInto)),
    )
    .all()
    .filter((o) => {
      if (Math.abs(o.firstSeenAt.getTime() - offer.firstSeenAt.getTime()) > REPOST_WINDOW_MS)
        return false;
      if (decided.has(pair(o.id, offerId).join(":"))) return false;
      if (!likelySameRole(o.title, offer.title)) return false;
      // Different source ids: a shared link means de-duplication already joined them.
      const theirs = db
        .select({ s: offerLinks.sourceId, e: offerLinks.externalId })
        .from(offerLinks)
        .where(eq(offerLinks.offerId, o.id))
        .all();
      return !theirs.some((l) => mine.has(`${l.s}:${l.e}`));
    })
    .sort((a, b) => a.firstSeenAt.getTime() - b.firstSeenAt.getTime())
    .map((o) => ({ id: o.id, title: o.title, firstSeenAt: o.firstSeenAt, sourceId: o.sourceId }));
}

export function markNotRepost(db: Db, a: number, b: number): void {
  const [offerA, offerB] = pair(a, b);
  db.insert(repostDecisions)
    .values({ offerA, offerB, decision: "not_same" })
    .onConflictDoNothing()
    .run();
}

export class RepostMergeError extends Error {
  override readonly name = "RepostMergeError";
}

/**
 * Merges one offer into the other as a repost (D4): the earlier one is kept; links, timeline,
 * people and the application (when only the merged offer has one) move to it; the merged offer is
 * hidden, never deleted. Refused when both have an application.
 */
export function mergeRepost(db: Db, a: number, b: number): { kept: number; merged: number } {
  return db.transaction((tx) => {
    const x = tx.select().from(offers).where(eq(offers.id, a)).get();
    const y = tx.select().from(offers).where(eq(offers.id, b)).get();
    if (!x || !y) throw new RepostMergeError("Offer not found");
    // A stale page must not merge an offer that is already merged (review of A-0051).
    if (x.mergedInto || y.mergedInto)
      throw new RepostMergeError("One of these offers is already merged");
    if (x.id === y.id) throw new RepostMergeError("Pick two different offers");
    const [keep, merge] = x.firstSeenAt.getTime() <= y.firstSeenAt.getTime() ? [x, y] : [y, x];
    const appOf = (id: number) =>
      tx.select().from(applications).where(eq(applications.offerId, id)).get();
    const keepApp = appOf(keep.id);
    const mergeApp = appOf(merge.id);
    if (keepApp && mergeApp)
      throw new RepostMergeError(
        "Both have an application: keep them apart and link them through a conversation",
      );
    tx.update(offerLinks).set({ offerId: keep.id }).where(eq(offerLinks.offerId, merge.id)).run();
    tx.update(timelineEvents)
      .set({ offerId: keep.id })
      .where(eq(timelineEvents.offerId, merge.id))
      .run();
    for (const p of tx.select().from(offerPeople).where(eq(offerPeople.offerId, merge.id)).all())
      tx.insert(offerPeople)
        .values({ ...p, offerId: keep.id })
        .onConflictDoNothing()
        .run();
    tx.delete(offerPeople).where(eq(offerPeople.offerId, merge.id)).run();
    if (mergeApp)
      tx.update(applications)
        .set({ offerId: keep.id })
        .where(eq(applications.id, mergeApp.id))
        .run();
    // The merged offer's own material follows it (review of A-0051): drafts (renumbered after the
    // kept offer's), outreach drafts, contacts, feedback, research, notifications and stories.
    const top =
      tx
        .select({ v: sql<number>`max(${drafts.version})` })
        .from(drafts)
        .where(eq(drafts.offerId, keep.id))
        .get()?.v ?? 0;
    tx.update(drafts)
      .set({ offerId: keep.id, version: sql`${drafts.version} + ${top}` })
      .where(eq(drafts.offerId, merge.id))
      .run();
    for (const t of [outreachDrafts, contactLog, offerFeedback, companyResearch, notifications])
      tx.update(t).set({ offerId: keep.id }).where(eq(t.offerId, merge.id)).run();
    const keepStories = tx
      .select({ id: storySuggestions.offerId })
      .from(storySuggestions)
      .where(eq(storySuggestions.offerId, keep.id))
      .get();
    if (keepStories)
      tx.delete(storySuggestions).where(eq(storySuggestions.offerId, merge.id)).run();
    else
      tx.update(storySuggestions)
        .set({ offerId: keep.id })
        .where(eq(storySuggestions.offerId, merge.id))
        .run();
    tx.update(offers).set({ mergedInto: keep.id }).where(eq(offers.id, merge.id)).run();
    const [offerA, offerB] = pair(keep.id, merge.id);
    tx.insert(repostDecisions)
      .values({ offerA, offerB, decision: "merged" })
      .onConflictDoNothing()
      .run();
    tx.insert(timelineEvents)
      .values({
        offerId: keep.id,
        applicationId: (keepApp ?? mergeApp)?.id ?? null,
        kind: "note",
        message: `Merged a repost: ${merge.title} (first seen ${merge.firstSeenAt.toISOString().slice(0, 10)})`,
        data: { merged: merge.id },
      })
      .run();
    return { kept: keep.id, merged: merge.id };
  });
}
