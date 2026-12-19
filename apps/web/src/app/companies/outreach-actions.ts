"use server";

// People per company, the contact log and outreach drafts (company-people-outreach). Names and
// contact details stay in the local database: nothing here sends them to the worker or a model.
import {
  normalizePersonName,
  parsePeopleLines,
  roleWithoutCompany,
} from "@job-radar/core/outreach";
import {
  CONTACT_CHANNELS,
  CONTACT_KINDS,
  OUTREACH_AUDIENCES,
  PERSON_KINDS,
  addContact,
  companyPeople,
  createPerson,
  deleteContact,
  getCompany,
  getPerson,
  setPersonKind,
} from "@job-radar/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { workerFetch } from "@/lib/worker";

export type OutreachResult = { ok: true; message: string } | { ok: false; error: string };

function refresh(companyId?: number | null, offerId?: number | null) {
  revalidatePath("/companies");
  if (companyId) revalidatePath(`/companies/${companyId}`);
  if (offerId) revalidatePath(`/offers/${offerId}`);
  revalidatePath("/people");
}

export interface PastedPersonRow {
  name: string;
  role: string | null;
  kind: string | null;
  /** Already at this company (matched by name). */
  existing: { id: number; name: string } | null;
}

/** Parses pasted people for a company, with no model and no network (D2). */
export async function previewPeople(companyId: number, text: string): Promise<PastedPersonRow[]> {
  const known = new Map(
    companyPeople(db(), companyId).map((p) => [normalizePersonName(p.name), p] as const),
  );
  const company = getCompany(db(), companyId)?.name ?? "";
  return parsePeopleLines(String(text).slice(0, 20_000))
    .slice(0, 100)
    .map((p) => {
      const k = known.get(normalizePersonName(p.name));
      return {
        ...p,
        role: roleWithoutCompany(p.role, company),
        existing: k ? { id: k.id, name: k.name } : null,
      };
    });
}

const addPeopleInput = z.object({
  companyId: z.number().int().positive(),
  rows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        role: z.string().trim().max(200).nullable(),
        kind: z.enum(PERSON_KINDS).nullable(),
      }),
    )
    .max(100),
});

/** Saves the confirmed new people at the company; known ones are skipped. */
export async function addPastedPeople(
  input: z.input<typeof addPeopleInput>,
): Promise<OutreachResult> {
  const r = addPeopleInput.safeParse(input);
  if (!r.success) return { ok: false, error: "Invalid request" };
  const company = getCompany(db(), r.data.companyId);
  if (!company) return { ok: false, error: "Company not found" };
  const known = new Set(companyPeople(db(), company.id).map((p) => normalizePersonName(p.name)));
  let added = 0;
  for (const row of r.data.rows) {
    if (known.has(normalizePersonName(row.name))) continue;
    createPerson(db(), {
      name: row.name,
      role: row.role || null,
      company: company.name,
      linkedinUrl: null,
      email: null,
      phone: null,
      other: null,
      note: null,
      kind: row.kind,
    });
    known.add(normalizePersonName(row.name));
    added++;
  }
  refresh(company.id);
  return { ok: true, message: `${added} ${added === 1 ? "person" : "people"} added` };
}

export async function changePersonKind(
  personId: number,
  kind: string | null,
): Promise<OutreachResult> {
  const k = z
    .enum(PERSON_KINDS)
    .nullable()
    .safeParse(kind || null);
  const person = getPerson(db(), personId);
  if (!k.success || !person) return { ok: false, error: "Invalid request" };
  setPersonKind(db(), personId, k.data);
  refresh(person.companyId);
  return { ok: true, message: "Saved" };
}

const contactInput = z.object({
  personId: z.number().int().positive(),
  offerId: z.number().int().positive().nullable(),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  channel: z.enum(CONTACT_CHANNELS),
  kind: z.enum(CONTACT_KINDS),
  note: z.string().trim().max(1000).nullable(),
});

/** Logs a contact the owner made or received, by hand (D3). */
export async function logContact(input: z.input<typeof contactInput>): Promise<OutreachResult> {
  const r = contactInput.safeParse(input);
  if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid request" };
  try {
    const entry = addContact(db(), r.data);
    refresh(entry.companyId, entry.offerId);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Not saved" };
  }
  return { ok: true, message: "Contact logged" };
}

export async function removeContact(
  id: number,
  companyId: number | null,
  offerId: number | null,
): Promise<OutreachResult> {
  if (!Number.isInteger(id)) return { ok: false, error: "Invalid request" };
  deleteContact(db(), id);
  refresh(companyId, offerId);
  return { ok: true, message: "Removed" };
}

const draftInput = z.object({
  companyId: z.number().int().positive(),
  offerId: z.number().int().positive().nullable(),
  audience: z.enum(OUTREACH_AUDIENCES),
  instruction: z.string().trim().max(500).nullable(),
});

/** Asks the worker for an outreach draft; the person is never sent (D6). */
export async function requestOutreachDraft(
  input: z.input<typeof draftInput>,
): Promise<OutreachResult> {
  const r = draftInput.safeParse(input);
  if (!r.success) return { ok: false, error: "Invalid request" };
  const res = await workerFetch(`/companies/${r.data.companyId}/outreach-drafts`, {
    method: "POST",
    body: JSON.stringify({
      audience: r.data.audience,
      offerId: r.data.offerId,
      instruction: r.data.instruction,
    }),
  });
  refresh(r.data.companyId, r.data.offerId);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, message: "Draft ready" };
}
