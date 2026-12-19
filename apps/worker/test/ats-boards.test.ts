import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  boardsToPoll,
  getCompany,
  listOffers,
  updateCompany,
  upsertCompany,
  upsertSource,
} from "@job-radar/db";
import { createPoliteFetcher, workableAdapter } from "@job-radar/sources";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { importCompaniesFileOnce } from "../src/ingest/company-file";
import { executeRun } from "../src/ingest/runner";
import { Notifier } from "../src/notifier";
import { testApp, testContext } from "./helpers";

function dataDirWith(yaml: string): string {
  const dir = mkdtempSync(join(tmpdir(), "job-radar-ats-"));
  mkdirSync(join(dir, "profile"));
  writeFileSync(join(dir, "profile", "companies.yaml"), yaml);
  return dir;
}

describe("one-time import of companies.yaml (ats-target-companies D2)", () => {
  it("imports every entry, renames the file, and a second start imports nothing", () => {
    const { db } = testContext();
    upsertCompany(db, { name: "Contoso Inc", normalizedName: "contoso" });
    const dir = dataDirWith(
      [
        "companies:",
        "  - { name: Contoso, ats: greenhouse, slug: contoso }",
        "  - { name: Fabrikam, ats: workable, slug: fabrikam }",
        "  - { name: Adatum, ats: lever, slug: adatum, enabled: false }",
      ].join("\n"),
    );
    expect(importCompaniesFileOnce(db, dir)).toEqual({ created: 2, updated: 1 });
    expect(existsSync(join(dir, "profile", "companies.yaml"))).toBe(false);
    expect(readFileSync(join(dir, "profile", "companies.imported.yaml"), "utf8")).toContain(
      "Adatum",
    );
    expect(boardsToPoll(db).map((c) => [c.name, c.ats])).toEqual([
      ["Contoso Inc", "greenhouse"],
      ["Fabrikam", "workable"],
    ]);
    expect(importCompaniesFileOnce(db, dir)).toBeNull();
  });
});

describe("Check board (ats-target-companies D3)", () => {
  const board = JSON.stringify({
    name: "Contoso",
    jobs: [
      { title: "Fictional Engineer", shortcode: "A1", url: "https://apply.workable.com/j/A1" },
      { title: "Fictional Designer", shortcode: "B2", url: "https://apply.workable.com/j/B2" },
    ],
  });

  it("reads the board once, returns the open roles and records them", async () => {
    const urls: string[] = [];
    const ctx = {
      ...testContext(),
      boardFetch: (async (u: string | URL | Request) => {
        urls.push(String(u));
        return new Response(board, { status: 200 });
      }) as typeof fetch,
    };
    const c = upsertCompany(ctx.db, { name: "Contoso", normalizedName: "contoso" });
    updateCompany(ctx.db, c.id, { ats: "workable", atsSlug: "contoso" });
    const res = await request(testApp(ctx).app).post(`/companies/${c.id}/check-board`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ openRoles: 2, error: null });
    expect(urls).toEqual(["https://www.workable.com/api/accounts/contoso?details=true"]);
    expect(getCompany(ctx.db, c.id)).toMatchObject({ boardOpenRoles: 2, boardError: null });
  });

  it("returns and records the error when the board does not answer", async () => {
    const ctx = {
      ...testContext(),
      boardFetch: (async () => new Response("nope", { status: 404 })) as typeof fetch,
    };
    const c = upsertCompany(ctx.db, { name: "Contoso", normalizedName: "contoso" });
    updateCompany(ctx.db, c.id, { ats: "lever", atsSlug: "gone" });
    const res = await request(testApp(ctx).app).post(`/companies/${c.id}/check-board`);
    expect(res.body.openRoles).toBeNull();
    expect(res.body.error).toMatch(/404/);
    expect(getCompany(ctx.db, c.id)?.boardError).toMatch(/404/);
  });

  it("refuses a company without a supported board", async () => {
    const ctx = testContext();
    const c = upsertCompany(ctx.db, { name: "Contoso", normalizedName: "contoso" });
    const res = await request(testApp(ctx).app).post(`/companies/${c.id}/check-board`);
    expect(res.status).toBe(400);
  });
});

describe("ATS runs read the company list (ats-target-companies D1, D5)", () => {
  const jobs = JSON.stringify({
    jobs: [
      {
        title: "Senior AI Engineer (Remote)",
        shortcode: "R1",
        url: "https://apply.workable.com/j/R1",
        telecommuting: true,
        description: "<p>Agentic RAG with TypeScript and Next.js.</p>",
      },
    ],
  });

  function runDeps(dataDir: string) {
    const ctx = testContext();
    const urls: string[] = [];
    upsertSource(ctx.db, { id: "workable", type: "workable", name: "Workable", enabled: true });
    const fetchImpl = (async (u: string | URL | Request) => {
      urls.push(String(u));
      return String(u).includes("/gone")
        ? new Response("nope", { status: 404 })
        : new Response(jobs, { status: 200 });
    }) as typeof fetch;
    return {
      ctx,
      urls,
      deps: {
        db: ctx.db,
        profile: ctx.profile,
        notifier: new Notifier(ctx.db),
        dataDir,
        adapters: { workable: workableAdapter },
        fetcherFactory: () =>
          createPoliteFetcher({ fetchImpl, minIntervalMs: 0, sleep: async () => {} }),
      },
    };
  }

  it("a run stores the board's offers through the pipeline and records each board read", async () => {
    const { ctx, urls, deps } = runDeps(mkdtempSync(join(tmpdir(), "job-radar-run-")));
    const a = upsertCompany(ctx.db, { name: "Contoso", normalizedName: "contoso" });
    updateCompany(ctx.db, a.id, { ats: "workable", atsSlug: "contoso" });
    const b = upsertCompany(ctx.db, { name: "Fabrikam", normalizedName: "fabrikam" });
    updateCompany(ctx.db, b.id, { ats: "workable", atsSlug: "gone" });

    const out = await executeRun(deps, "workable", "manual");
    expect(out.status).toBe("finished");
    expect(urls).toHaveLength(2);
    const stored = listOffers(ctx.db, {}).rows;
    expect(stored.map((o) => [o.title, o.companyName])).toEqual([
      ["Senior AI Engineer (Remote)", "Contoso"],
    ]);
    expect(getCompany(ctx.db, a.id)).toMatchObject({ boardOpenRoles: 1, boardError: null });
    expect(getCompany(ctx.db, b.id)?.boardError).toMatch(/404/);
  });

  it("while companies.yaml is still there (not imported), runs read the file as before", async () => {
    const dir = dataDirWith("companies:\n  - { name: Adatum, ats: workable, slug: adatum }\n");
    const { ctx, urls, deps } = runDeps(dir);
    const a = upsertCompany(ctx.db, { name: "Contoso", normalizedName: "contoso" });
    updateCompany(ctx.db, a.id, { ats: "workable", atsSlug: "contoso" });
    await executeRun(deps, "workable", "manual");
    expect(urls).toEqual(["https://www.workable.com/api/accounts/adatum?details=true"]);
  });

  it("an invalid companies.yaml is not imported and stays in place", () => {
    const { db } = testContext();
    const dir = dataDirWith(
      "companies:\n  - { name: Adatum, ats: smartrecruiters, slug: adatum }\n",
    );
    expect(() => importCompaniesFileOnce(db, dir)).toThrow(/companies.yaml is invalid/);
    expect(existsSync(join(dir, "profile", "companies.yaml"))).toBe(true);
    expect(existsSync(join(dir, "profile", "companies.imported.yaml"))).toBe(false);
  });
});
