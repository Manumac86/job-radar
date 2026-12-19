import { FakeLlmClient, LlmBudget } from "@job-radar/core";
import {
  addContact,
  createPerson,
  getOffer,
  latestOutreachDrafts,
  upsertSource,
  listNotifications,
  llmUsageStore,
  upsertCompany,
} from "@job-radar/db";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DraftService } from "../src/drafts/service";
import { ingestOffers } from "../src/ingest/pipeline";
import { Notifier } from "../src/notifier";
import { sendOutreachFollowUps } from "../src/pipeline/jobs";
import { testContext } from "./helpers";

const jane = (ctx: ReturnType<typeof testContext>) =>
  createPerson(ctx.db, {
    name: "Jane Roe",
    role: "VP Engineering",
    company: "Contoso",
    linkedinUrl: null,
    email: "jane@contoso.example",
    phone: null,
    other: null,
    note: null,
  });

// Noon in Madrid on the given day.
const at = (day: string) => new Date(`${day}T11:00:00Z`);

describe("outreach follow-ups (company-people-outreach D4)", () => {
  it("one reminder after N days with no reply, naming the person and the company", () => {
    const ctx = testContext();
    const notifier = new Notifier(ctx.db);
    const p = jane(ctx);
    addContact(ctx.db, {
      personId: p.id,
      occurredOn: "2026-12-10",
      channel: "linkedin",
      kind: "first_message",
    });
    expect(sendOutreachFollowUps(ctx.db, notifier, 5, at("2026-12-14"))).toBe(0);
    expect(sendOutreachFollowUps(ctx.db, notifier, 5, at("2026-12-15"))).toBe(1);
    expect(sendOutreachFollowUps(ctx.db, notifier, 5, at("2026-12-16"))).toBe(0);
    const sent = listNotifications(ctx.db).filter((n) => n.kind === "follow_up");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.title).toBe("Follow up with Jane Roe at Contoso? No reply in 5 days");
    // Contact details never go into the reminder.
    expect(JSON.stringify(sent)).not.toContain("jane@contoso.example");
  });

  it("a reply logged before N days means no reminder; an empty setting sends none", () => {
    const ctx = testContext();
    const notifier = new Notifier(ctx.db);
    const p = jane(ctx);
    addContact(ctx.db, {
      personId: p.id,
      occurredOn: "2026-12-10",
      channel: "email",
      kind: "first_message",
    });
    expect(sendOutreachFollowUps(ctx.db, notifier, null, at("2026-12-20"))).toBe(0);
    addContact(ctx.db, {
      personId: p.id,
      occurredOn: "2026-12-13",
      channel: "email",
      kind: "reply",
    });
    expect(sendOutreachFollowUps(ctx.db, notifier, 5, at("2026-12-20"))).toBe(0);
  });
});

describe("outreach drafts (company-people-outreach D5, D6)", () => {
  function setup(responses: unknown[]) {
    const ctx = testContext();
    const client = new FakeLlmClient(responses);
    const budget = new LlmBudget(llmUsageStore(ctx.db), () => ({ scoring: 100, drafts: 1 }));
    const drafts = new DraftService({ db: ctx.db, profile: ctx.profile, client, budget });
    return { ctx, client, app: createApp({ ...ctx, drafts }) };
  }
  const reply = {
    connection_note: "Hi [NAME], I build agentic RAG in TypeScript.",
    message: "Hi [NAME], would you have 15 minutes?",
    verify_before_sending: [],
  };

  it("drafts for a company with no offer, keeps people out of the prompt, and counts in the cap", async () => {
    const s = setup([reply, reply]);
    const p = jane(s.ctx);
    const res = await request(s.app)
      .post(`/companies/${p.companyId}/outreach-drafts`)
      .send({ audience: "decision_maker" })
      .expect(201);
    expect(res.body).toMatchObject({ offerId: null, audience: "decision_maker", version: 1 });
    const prompt = `${s.client.requests[0]?.system}\n${s.client.requests[0]?.prompt}`;
    expect(prompt).toContain("Contoso");
    expect(prompt).not.toMatch(/Jane|Roe|jane@/);
    // The daily drafts cap is 1 here: the next one is refused.
    await request(s.app)
      .post(`/companies/${p.companyId}/outreach-drafts`)
      .send({ audience: "recruiter" })
      .expect(429);
  });

  it("a referral request on an offer is attached to it and the prompt carries the role", async () => {
    const s = setup([reply]);
    upsertSource(s.ctx.db, { id: "ashby", type: "ashby", name: "Ashby" });
    const [offerId] = ingestOffers(
      s.ctx.db,
      "ashby",
      [
        {
          sourceId: "ashby",
          externalId: "ref-1",
          sourceUrl: "https://jobs.example.invalid/ref-1",
          title: "Staff Platform Engineer",
          companyName: "Contoso",
          remotePolicy: "remote",
          description: "Platform work in TypeScript.",
        },
      ],
      s.ctx.profile.get()!.preferences,
    ).newOfferIds;
    const offer = getOffer(s.ctx.db, offerId ?? 0);
    const res = await request(s.app)
      .post(`/companies/${offer?.companyId}/outreach-drafts`)
      .send({ audience: "referral", offerId })
      .expect(201);
    expect(res.body).toMatchObject({ offerId, audience: "referral" });
    expect(latestOutreachDrafts(s.ctx.db, offer?.companyId ?? 0, offerId ?? 0)).toHaveLength(1);
    // The company-level list (no offer) does not mix it in.
    expect(latestOutreachDrafts(s.ctx.db, offer?.companyId ?? 0)).toHaveLength(0);
    expect(s.client.requests[0]?.prompt).toContain("Staff Platform Engineer");
    expect(s.client.requests[0]?.prompt).toContain("referral");
  });

  it("refuses an offer of another company and an unknown audience", async () => {
    const s = setup([reply]);
    const c = upsertCompany(s.ctx.db, { name: "Contoso", normalizedName: "contoso" });
    await request(s.app)
      .post(`/companies/${c.id}/outreach-drafts`)
      .send({ audience: "boss" })
      .expect(400);
    await request(s.app)
      .post(`/companies/${c.id}/outreach-drafts`)
      .send({ audience: "peer", offerId: 999 })
      .expect(400);
  });
});
