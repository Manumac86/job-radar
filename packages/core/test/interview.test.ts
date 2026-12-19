import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FakeLlmClient,
  answersFor,
  loadInterview,
  parseInterview,
  roleLevel,
  suggestStories,
  type InterviewBank,
} from "../src/index";
import { loadSeedProfile } from "./seed-profile";

const story = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Story ${id}`,
  themes: ["achievement"],
  situation: "S",
  task: "T",
  action: "A",
  result: "R",
  ...extra,
});

describe("interview.yaml (interview-story-bank D1)", () => {
  it("a missing file is an empty bank, not an error", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-interview-"));
    expect(loadInterview(dir)).toMatchObject({ bank: { stories: [] }, errors: [], hash: "" });
  });

  it("loads a valid file, with a story without a CV line", () => {
    const load = parseInterview(
      JSON.stringify({
        stories: [story("migration-deadline", { themes: ["pressure_deadline", "leading_change"] })],
        career_answers: [{ question: "Why now?", answer: "Because.", show_for: "ic" }],
        questions_to_ask: ["How do you ship?"],
      }),
    );
    expect(load.errors).toEqual([]);
    expect(load.bank.stories[0]).toMatchObject({
      themes: ["pressure_deadline", "leading_change"],
      cv_line: null,
    });
    expect(load.bank.careerAnswers[0]?.show_for).toBe("ic");
    expect(load.bank.questions).toEqual(["How do you ship?"]);
    expect(load.hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it("a bad theme or a repeated id skips that story with the exact field, and keeps the others", () => {
    const load = parseInterview(
      JSON.stringify({
        stories: [story("one"), story("two", { themes: ["heroics"] }), story("one")],
      }),
    );
    expect(load.bank.stories.map((s) => s.id)).toEqual(["one"]);
    expect(load.errors[0]).toMatch(/^stories\[1\]\.themes\.0: /);
    expect(load.errors[1]).toBe('stories[2].id: "one" is used by another story');
  });

  it("the seed profile ships a fictional example", () => {
    const seed = loadInterview(join(import.meta.dirname, "..", "..", "..", "profile-seed"));
    expect(seed.errors).toEqual([]);
    expect(seed.bank.stories.length).toBeGreaterThanOrEqual(3);
  });
});

describe("role level (interview-story-bank D4)", () => {
  it.each([
    ["Senior Software Engineer", "ic"],
    ["Staff Engineer", "ic"],
    ["Tech Lead, Platform", "ic"],
    ["Engineering Manager", "management"],
    ["Head of Engineering", "management"],
    ["VP Engineering", "management"],
    ["CTO", "management"],
    ["Engineering Lead", "management"],
  ] as const)("%s → %s", (title, level) => {
    expect(roleLevel(title)).toBe(level);
  });

  it("shows IC answers for IC roles and hides them for management roles", () => {
    const answers = [
      { question: "IC", answer: "a", show_for: "ic" as const },
      { question: "All", answer: "b", show_for: "all" as const },
    ];
    expect(answersFor(answers, "Senior Software Engineer").map((a) => a.question)).toEqual([
      "IC",
      "All",
    ]);
    expect(answersFor(answers, "Engineering Manager").map((a) => a.question)).toEqual(["All"]);
  });
});

describe("story suggestions (interview-story-bank D2)", () => {
  const profile = loadSeedProfile();
  const cvLine =
    profile.cv
      .split("\n")
      .find((l) => l.startsWith("- "))
      ?.slice(2) ?? "";
  const bank: InterviewBank = {
    stories: ["a", "b", "c", "d", "e"].map(
      (id) => parseInterview(JSON.stringify({ stories: [story(id)] })).bank.stories[0]!,
    ),
    careerAnswers: [],
    questions: [],
  };
  const offer = {
    title: "Senior Engineer",
    mustHaves: ["led a team through a platform migration"],
    description: "",
  };

  it("drops unknown stories, removes a CV line not in the CV, and keeps at most four", async () => {
    const client = new FakeLlmClient([
      {
        suggestions: [
          {
            story_id: "a",
            requirement: "led a team through a platform migration",
            cv_line: `  ${cvLine}  `,
          },
          { story_id: "ghost", requirement: "x", cv_line: null },
          { story_id: "b", requirement: "y", cv_line: "Won a Nobel prize." },
          { story_id: "c", requirement: "z", cv_line: null },
          { story_id: "d", requirement: "w", cv_line: null },
          { story_id: "e", requirement: "v", cv_line: null },
        ],
      },
    ]);
    const out = await suggestStories({ client }, profile, bank, offer);
    expect(out.suggestions.map((s) => s.story_id)).toEqual(["a", "b", "c", "d"]);
    expect(out.suggestions[0]?.cv_line).toBe(cvLine);
    expect(out.suggestions[1]?.cv_line).toBeNull();
    expect(client.requests[0]?.prompt).toContain("led a team through a platform migration");
  });

  it("an empty bank makes no call", async () => {
    const client = new FakeLlmClient([]);
    const out = await suggestStories(
      { client },
      profile,
      { stories: [], careerAnswers: [], questions: [] },
      offer,
    );
    expect(out.suggestions).toEqual([]);
    expect(client.requests).toHaveLength(0);
  });
});

describe("interview material, review follow-ups (A-0062)", () => {
  const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");

  it("the example stories are copied only into a brand-new profile", async () => {
    const { ensureProfileFiles } = await import("../src/index");
    const { existsSync, writeFileSync } = await import("node:fs");
    const fresh = mkdtempSync(join(tmpdir(), "job-radar-fresh-"));
    ensureProfileFiles(fresh, seedDir);
    expect(existsSync(join(fresh, "interview.yaml"))).toBe(true);
    const existing = mkdtempSync(join(tmpdir(), "job-radar-existing-"));
    writeFileSync(join(existing, "cv.md"), "# The owner's own CV\n");
    ensureProfileFiles(existing, seedDir);
    expect(existsSync(join(existing, "interview.yaml"))).toBe(false);
    expect(loadInterview(existing).bank.stories).toEqual([]);
  });

  it("a question over 300 characters is reported, never shortened", () => {
    const load = parseInterview(JSON.stringify({ questions_to_ask: ["Short?", "x".repeat(301)] }));
    expect(load.bank.questions).toEqual(["Short?"]);
    expect(load.errors).toEqual(["questions_to_ask[1]: At most 300 characters"]);
  });

  it("a CV line must match the CV's bullet word for word, and the CV's own text is shown", async () => {
    const profile = loadSeedProfile();
    const bullet =
      profile.cv
        .split("\n")
        .find((l) => l.startsWith("- "))
        ?.slice(2) ?? "";
    const bank = parseInterview(JSON.stringify({ stories: [story("a"), story("b")] })).bank;
    const client = new FakeLlmClient([
      {
        suggestions: [
          { story_id: "a", requirement: "r", cv_line: `- ${bullet.replace(/\s+/, "  ")}` },
          { story_id: "b", requirement: "r", cv_line: bullet.toUpperCase() },
        ],
      },
    ]);
    const out = await suggestStories({ client }, profile, bank, {
      title: "T",
      mustHaves: ["r"],
      description: "",
    });
    expect(out.suggestions[0]?.cv_line).toBe(bullet);
    expect(out.suggestions[1]?.cv_line).toBeNull();
  });
});
