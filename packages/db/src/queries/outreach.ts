// People per company, the contact log and outreach drafts (company-people-outreach).
// Names and contact details stay in the database: nothing here builds a prompt.
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../client";
import {
  CONTACT_CHANNELS,
  CONTACT_KINDS,
  companies,
  contactLog,
  offers,
  outreachDrafts,
  people,
  type OutreachAudience,
  type PersonKind,
} from "../schema";

export type ContactEntry = typeof contactLog.$inferSelect;
export type OutreachDraft = typeof outreachDrafts.$inferSelect;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];
export type ContactKind = (typeof CONTACT_KINDS)[number];

/** Decision makers, recruiters and peers per company, for the companies list (D1). */
export function kindCounts(
  db: Db,
  companyIds?: number[],
): Map<number, { decision_maker: number; recruiter: number; peer: number }> {
  const rows = db
    .select({ companyId: people.companyId, kind: people.kind, n: sql<number>`count(*)` })
    .from(people)
    .where(
      and(
        isNotNull(people.companyId),
        companyIds ? inArray(people.companyId, companyIds) : undefined,
      ),
    )
    .groupBy(people.companyId, people.kind)
    .all();
  const out = new Map<number, { decision_maker: number; recruiter: number; peer: number }>();
  for (const r of rows) {
    if (r.companyId === null) continue;
    const c = out.get(r.companyId) ?? { decision_maker: 0, recruiter: 0, peer: 0 };
    if (r.kind === "decision_maker" || r.kind === "recruiter" || r.kind === "peer")
      c[r.kind] += r.n;
    out.set(r.companyId, c);
  }
  return out;
}

/** Sets a person's kind (the owner confirms a suggestion or changes it). */
export function setPersonKind(db: Db, personId: number, kind: PersonKind | null): void {
  db.update(people).set({ kind, updatedAt: new Date() }).where(eq(people.id, personId)).run();
}

export interface ContactInput {
  personId: number;
  offerId?: number | null;
  occurredOn: string;
  channel: ContactChannel;
  kind: ContactKind;
  note?: string | null;
}

/** Logs a contact; the company is the person's (D3). */
export function addContact(db: Db, input: ContactInput): ContactEntry {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurredOn)) throw new Error("Use a date like 2026-12-17");
  const person = db.select().from(people).where(eq(people.id, input.personId)).get();
  if (!person) throw new Error("Person not found");
  return db
    .insert(contactLog)
    .values({
      personId: person.id,
      companyId: person.companyId,
      offerId: input.offerId ?? null,
      occurredOn: input.occurredOn,
      channel: input.channel,
      kind: input.kind,
      note: input.note?.trim() || null,
    })
    .returning()
    .get();
}

export function deleteContact(db: Db, id: number): void {
  db.delete(contactLog).where(eq(contactLog.id, id)).run();
}

export type ContactRow = ContactEntry & {
  personName: string;
  personKind: PersonKind | null;
  companyName: string | null;
  offerTitle: string | null;
};

/** The log for a person, a company or an offer, newest first. */
export function listContacts(
  db: Db,
  f: { personId?: number; companyId?: number; offerId?: number },
): ContactRow[] {
  return db
    .select({
      entry: contactLog,
      personName: people.name,
      personKind: people.kind,
      companyName: companies.name,
      offerTitle: offers.title,
    })
    .from(contactLog)
    .innerJoin(people, eq(people.id, contactLog.personId))
    .leftJoin(companies, eq(companies.id, contactLog.companyId))
    .leftJoin(offers, eq(offers.id, contactLog.offerId))
    .where(
      and(
        f.personId !== undefined ? eq(contactLog.personId, f.personId) : undefined,
        // The company's log: entries logged there, and those of people who work there now.
        f.companyId !== undefined
          ? or(eq(contactLog.companyId, f.companyId), eq(people.companyId, f.companyId))
          : undefined,
        f.offerId !== undefined ? eq(contactLog.offerId, f.offerId) : undefined,
      ),
    )
    .orderBy(desc(contactLog.occurredOn), desc(contactLog.id))
    .all()
    .map((r) => ({
      ...r.entry,
      personName: r.personName,
      personKind: r.personKind,
      companyName: r.companyName,
      offerTitle: r.offerTitle,
    }));
}

/** Contacts in a date range (inclusive), for the weekly plan (A-0061). */
export function contactsBetween(db: Db, from: string, to: string): ContactRow[] {
  return listContacts(db, {}).filter((c) => c.occurredOn >= from && c.occurredOn <= to);
}

/**
 * First messages and follow-ups with nothing logged for the same person since, older than
 * `days` before `today`, and not reminded yet (D4).
 */
export function outreachFollowUpsDue(
  db: Db,
  days: number,
  today: string,
  /** Today lists them until a reply or a new message is logged, reminded or not. */
  opts: { includeReminded?: boolean } = {},
): ContactRow[] {
  const cutoff = shiftDay(today, -days);
  const ids = db.$client
    .prepare(
      `select o.id as id from contact_log o
       where o.kind in ('first_message', 'follow_up')
         and (? = 1 or o.reminded_at is null)
         and o.occurred_on <= ?
         and not exists (
           select 1 from contact_log l
           where l.person_id = o.person_id
             and (l.occurred_on > o.occurred_on or (l.occurred_on = o.occurred_on and l.id > o.id))
         )`,
    )
    .all(opts.includeReminded ? 1 : 0, cutoff) as { id: number }[];
  if (!ids.length) return [];
  const wanted = new Set(ids.map((r) => r.id));
  return listContacts(db, {}).filter((c) => wanted.has(c.id));
}

export function markContactReminded(db: Db, id: number, at = new Date()): void {
  db.update(contactLog).set({ remindedAt: at }).where(eq(contactLog.id, id)).run();
}

/** YYYY-MM-DD shifted by whole days. */
export function shiftDay(day: string, by: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}

export interface OutreachDraftInput {
  companyId: number;
  offerId: number | null;
  audience: OutreachAudience;
  connectionNote: string;
  message: string;
  verify: string[];
  shortened: boolean;
  instruction: string | null;
  model: string | null;
}

/** Stores a new version per (company, offer, audience) (D5). */
export function createOutreachDraft(db: Db, input: OutreachDraftInput): OutreachDraft {
  return db.transaction((tx) => {
    const last = tx
      .select({ v: sql<number>`max(${outreachDrafts.version})` })
      .from(outreachDrafts)
      .where(sameSlot(input.companyId, input.offerId, input.audience))
      .get();
    return tx
      .insert(outreachDrafts)
      .values({ ...input, version: (last?.v ?? 0) + 1 })
      .returning()
      .get();
  });
}

function sameSlot(companyId: number, offerId: number | null, audience: OutreachAudience) {
  return and(
    eq(outreachDrafts.companyId, companyId),
    offerId === null ? isNull(outreachDrafts.offerId) : eq(outreachDrafts.offerId, offerId),
    eq(outreachDrafts.audience, audience),
  );
}

/** The latest draft of each audience for a company (offer or none), newest first. */
export function latestOutreachDrafts(
  db: Db,
  companyId: number,
  offerId: number | null = null,
): OutreachDraft[] {
  const all = db
    .select()
    .from(outreachDrafts)
    .where(
      and(
        eq(outreachDrafts.companyId, companyId),
        offerId === null ? isNull(outreachDrafts.offerId) : eq(outreachDrafts.offerId, offerId),
      ),
    )
    .orderBy(desc(outreachDrafts.version), desc(outreachDrafts.id))
    .all();
  const seen = new Set<string>();
  return all.filter((d) => (seen.has(d.audience) ? false : (seen.add(d.audience), true)));
}

/** The latest draft for one slot, if any. */
export function latestOutreachDraft(
  db: Db,
  companyId: number,
  offerId: number | null,
  audience: OutreachAudience,
): OutreachDraft | undefined {
  return db
    .select()
    .from(outreachDrafts)
    .where(sameSlot(companyId, offerId, audience))
    .orderBy(desc(outreachDrafts.version))
    .get();
}
