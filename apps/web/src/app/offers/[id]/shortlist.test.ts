import { beforeEach, describe, expect, it, vi } from "vitest";

// interview-story-bank D3: shortlisting asks the worker for stories in the background, keeping
// existing ones (?when=shortlist); the worker makes no call when the bank is empty.
const calls: string[] = [];
vi.mock("@/lib/worker", () => ({
  workerFetch: async (path: string) => {
    calls.push(path);
    return { ok: true, data: {} };
  },
}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: () => ({}) }));
vi.mock("../../settings/actions", () => ({ saveProfileText: async () => ({ ok: true }) }));
vi.mock("@job-radar/db", async (original) => ({
  ...(await original<typeof import("@job-radar/db")>()),
  getOffer: () => ({ id: 7, companyId: 3 }),
  setTriage: () => {},
}));

const { shortlistOffer } = await import("./actions");

describe("shortlist triggers story suggestions (interview-story-bank D3)", () => {
  beforeEach(() => void calls.splice(0));
  it("asks for stories, keeping existing ones, next to the company research", async () => {
    expect(await shortlistOffer(7)).toMatchObject({ ok: true });
    expect(calls).toContain("/offers/7/stories?when=shortlist");
    expect(calls).toContain("/companies/3/research?reason=shortlist");
  });
});
