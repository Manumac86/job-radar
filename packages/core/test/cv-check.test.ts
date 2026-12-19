// cv-checks (A-0054), on the fictional example profile and fictional variants.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FALLBACK_QUESTION,
  FakeLlmClient,
  LlmCapReachedError,
  bulletsWithoutResult,
  checkCv,
  cvCheckHash,
  hasMeasurableResult,
  loadInterview,
  proposesFigure,
  type LlmBudget,
  type Story,
} from "../src/index";

const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");
const MASTER = readFileSync(join(seedDir, "cv.md"), "utf8");
const STORIES = loadInterview(seedDir).bank.stories;

const VARIANT = `# Alex Rivera
Frontend Lead

## Experience
### Contoso Payments — Frontend Lead · 2018 – 2022
- Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.
- Built vector search with MongoDB Atlas for the help center.
- Doubled the share of merchants on the self-serve plan.

## Skills
- TypeScript, React, design systems
`;

const SEARCH_STORY: Story = {
  id: "search-relaunch",
  title: "Search relaunch",
  themes: ["complex_problem"],
  situation: "Help-center search returned stale articles; we moved the embeddings to Milvus.",
  task: "Make search answer current questions.",
  action: "I rebuilt the indexing job.",
  result: "Support tickets about search went down.",
  cv_line: null,
};

describe("bullets with no measurable result (D1)", () => {
  it("lists the seed CV's experience bullets that state no result, and nothing else", () => {
    expect(bulletsWithoutResult(MASTER)).toEqual([
      "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.",
      "Introduced end-to-end tests and CI that took releases from monthly to daily.",
      "Built websites and e-commerce stores for small businesses.",
    ]);
  });

  it("does not flag digits, a percentage, an amount or a count word", () => {
    for (const t of [
      "used by 3,000 analysts a week",
      "cut costs by 30%",
      "saved €40k a year",
      "cut page load time by half",
      "shipped twice as often",
      "tripled sign-ups",
    ])
      expect(hasMeasurableResult(t), t).toBe(true);
    expect(hasMeasurableResult("Owned the merchant dashboard and its design system.")).toBe(false);
    // Whole words only: "everyone" is not "every", "halfway" is not "half".
    expect(hasMeasurableResult("Helped everyone halfway")).toBe(false);
  });

  it("ignores headings, the Skills section, and bullets outside a role", () => {
    expect(bulletsWithoutResult(VARIANT)).toEqual([
      "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.",
      "Built vector search with MongoDB Atlas for the help center.",
    ]);
    expect(bulletsWithoutResult("## Experience\n- A bullet before any role line\n")).toEqual([]);
  });
});

describe("bullet layouts (review of A-0054)", () => {
  it("reads ## roles under # Experience, '&' headings, + and numbered bullets, and wrapped lines", () => {
    expect(
      bulletsWithoutResult(
        "# Experience\n## Contoso — Lead\n- Owned the dashboard.\n- Cut load time by 40%.\n# Skills\n- React\n",
      ),
    ).toEqual(["Owned the dashboard."]);
    expect(
      bulletsWithoutResult(
        "## Experience & Tech Leadership\n**Contoso**\n+ Led the platform team.\n",
      ),
    ).toEqual(["Led the platform team."]);
    expect(
      bulletsWithoutResult(
        "## Experience\n### Contoso\n1. Ran the design reviews.\n2) Hired 4 engineers.\n",
      ),
    ).toEqual(["Ran the design reviews."]);
    // A bullet wrapped onto two lines is read whole: its result is on the second line.
    expect(
      bulletsWithoutResult(
        "## Experience\n### Contoso\n- Owned the dashboard and cut\n  load time by 40%.\n- Ran the on-call rota\n  for the team.\n",
      ),
    ).toEqual(["Ran the on-call rota for the team."]);
  });
});

describe("questions never propose a figure (D3, review of A-0054)", () => {
  it("treats digits and number words as figures", () => {
    for (const q of [
      "Did it reach about a thousand merchants?",
      "Did it save around five hours a week?",
      "Was it used by 3,000 analysts?",
      "Did it cut costs by half?",
    ])
      expect(proposesFigure(q), q).toBe(true);
    expect(proposesFigure("How many merchants used the dashboard each month?")).toBe(false);
  });
});

describe("input hash (D4)", () => {
  it("changes when the checked CV, the master CV or a story changes", () => {
    const base = cvCheckHash(VARIANT, MASTER, STORIES);
    expect(cvCheckHash(VARIANT, MASTER, STORIES)).toBe(base);
    expect(cvCheckHash(`${VARIANT} `, MASTER, STORIES)).not.toBe(base);
    expect(cvCheckHash(VARIANT, `${MASTER}\n`, STORIES)).not.toBe(base);
    expect(cvCheckHash(VARIANT, MASTER, [...STORIES, SEARCH_STORY])).not.toBe(base);
  });
});

describe("the check call and its guards (D2, D3, D5)", () => {
  const input = (overrides = {}) => ({
    documentId: "frontend-lead",
    text: VARIANT,
    master: MASTER,
    stories: [...STORIES, SEARCH_STORY],
    model: "sonnet",
    ...overrides,
  });

  it("adds one question per bullet and discards a suggestion that contains a number", async () => {
    const client = new FakeLlmClient([
      {
        questions: [
          { bullet: 0, question: "How many merchants used the dashboard each month?" },
          { bullet: 1, question: "Say it served 5,000 merchants" },
        ],
        contradictions: [],
      },
    ]);
    const r = await checkCv({ client }, input());
    expect(r.bullets).toEqual([
      {
        text: "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.",
        question: "How many merchants used the dashboard each month?",
      },
      {
        text: "Built vector search with MongoDB Atlas for the help center.",
        question: FALLBACK_QUESTION,
      },
    ]);
    expect(client.requests[0]).toMatchObject({ kind: "drafting", schemaName: "cv_check" });
    expect(FALLBACK_QUESTION).toBe("Ask yourself which result this work had");
  });

  it("keeps a contradiction whose quotes are both verbatim, with its source", async () => {
    const client = new FakeLlmClient([
      {
        questions: [],
        contradictions: [
          {
            field: "stack",
            cv_quote: "vector search with MongoDB Atlas",
            other_quote: "we moved the embeddings to Milvus",
            source: "search-relaunch",
            note: "Different vector database.",
          },
          {
            field: "dates",
            cv_quote: "2018 – 2022",
            other_quote: "2019 – 2022",
            source: "master",
            note: "Start year differs.",
          },
        ],
      },
    ]);
    const r = await checkCv({ client }, input());
    expect(r.contradictions).toEqual([
      {
        field: "stack",
        quote: "vector search with MongoDB Atlas",
        otherQuote: "we moved the embeddings to Milvus",
        source: "Story: Search relaunch",
        note: "Different vector database.",
      },
      {
        field: "dates",
        quote: "2018 – 2022",
        otherQuote: "2019 – 2022",
        source: "Master CV",
        note: "Start year differs.",
      },
    ]);
    expect(r.storyBankEmpty).toBe(false);
  });

  it("drops an invented quote, an unknown field and an unknown source", async () => {
    const client = new FakeLlmClient([
      {
        questions: [],
        contradictions: [
          {
            field: "stack",
            cv_quote: "vector search with Pinecone",
            other_quote: "we moved the embeddings to Milvus",
            source: "search-relaunch",
            note: "Invented CV quote.",
          },
          {
            field: "salary",
            cv_quote: "Frontend Lead",
            other_quote: "Senior Full-Stack Engineer",
            source: "master",
            note: "Not one of the four fields.",
          },
          {
            field: "title",
            cv_quote: "Frontend Lead",
            other_quote: "Senior Full-Stack Engineer",
            source: "some-other-story",
            note: "Unknown story.",
          },
        ],
      },
    ]);
    expect((await checkCv({ client }, input())).contradictions).toEqual([]);
  });

  it("compares the master CV with the stories only", async () => {
    const client = new FakeLlmClient([
      {
        questions: [],
        contradictions: [
          {
            field: "title",
            cv_quote: "Senior Full-Stack Engineer",
            other_quote: "Senior Full-Stack Engineer",
            source: "master",
            note: "The master is not compared with itself.",
          },
        ],
      },
    ]);
    const r = await checkCv({ client }, input({ documentId: "master", text: MASTER }));
    expect(r.contradictions).toEqual([]);
    expect(client.requests[0]!.prompt).not.toContain('Master CV (source "master")');
    expect(client.requests[0]!.prompt).toContain("search-relaunch");
  });

  it("with no story bank, compares a variant with the master CV and says the bank is empty", async () => {
    const client = new FakeLlmClient([{ questions: [], contradictions: [] }]);
    const r = await checkCv({ client }, input({ stories: [] }));
    expect(r.storyBankEmpty).toBe(true);
    expect(client.requests[0]!.prompt).toContain('Master CV (source "master")');
    expect(client.requests[0]!.prompt).not.toContain("Interview stories");
  });

  it("makes no call for a master CV with no flagged bullets and no stories", async () => {
    const client = new FakeLlmClient([]);
    const r = await checkCv(
      { client },
      input({
        documentId: "master",
        text: "## Experience\n### Acme\n- Cut costs by 30%.\n",
        stories: [],
      }),
    );
    expect(client.requests).toHaveLength(0);
    expect(r).toMatchObject({ bullets: [], contradictions: [], skipped: null });
  });

  it("returns the deterministic list alone when the daily budget is used up (D5)", async () => {
    const client = new FakeLlmClient([]);
    const budget = {
      assertAvailable: () => {
        throw new LlmCapReachedError("drafting", 20, "2026-12-19");
      },
      record: () => undefined,
    } as unknown as LlmBudget;
    const r = await checkCv({ client, budget }, input());
    expect(client.requests).toHaveLength(0);
    expect(r.skipped).toBe("budget");
    expect(r.bullets.map((b) => b.question)).toEqual([null, null]);
    expect(r.contradictions).toEqual([]);
  });
});

describe("contradiction sources (review of A-0054)", () => {
  it("keeps a language contradiction, matches a story's title, and 'master' means the master CV", async () => {
    const masterStory: Story = { ...SEARCH_STORY, id: "master", title: "A story called master" };
    const client = new FakeLlmClient([
      {
        questions: [],
        contradictions: [
          {
            field: "language",
            cv_quote: "English (native)",
            other_quote: "English (full professional)",
            source: "master",
            note: "Different English level.",
          },
          {
            field: "title",
            cv_quote: "Search relaunch lead",
            other_quote: "Search relaunch",
            source: "search-relaunch",
            note: "Quoted from the story title.",
          },
        ],
      },
    ]);
    const r = await checkCv(
      { client },
      {
        documentId: "frontend-lead",
        text: `${VARIANT}\n## Languages\nEnglish (native)\n\nSearch relaunch lead`,
        master: MASTER,
        stories: [SEARCH_STORY, masterStory],
        model: "sonnet",
      },
    );
    expect(r.contradictions.map((c) => [c.field, c.source])).toEqual([
      ["language", "Master CV"],
      ["title", "Story: Search relaunch"],
    ]);
  });
});
