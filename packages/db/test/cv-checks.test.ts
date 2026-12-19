// cv-checks D4: one stored check per CV, marked out of date when its inputs change.
import { describe, expect, it } from "vitest";
import {
  cvChecksFor,
  deleteCvCheck,
  getCvCheck,
  saveCvCheck,
  type CvCheckStored,
} from "../src/index";
import { memoryDb } from "./helpers";

const result = (question: string | null): CvCheckStored => ({
  bullets: [{ text: "Owned the merchant dashboard.", question }],
  contradictions: [],
  storyBankEmpty: true,
  skipped: null,
  model: "sonnet",
});

describe("cv_checks", () => {
  it("keeps one row per document and replaces it on a new check", () => {
    const db = memoryDb();
    saveCvCheck(db, { documentId: "master", inputHash: "aaa", result: result("First?") });
    saveCvCheck(db, {
      documentId: "master",
      inputHash: "bbb",
      result: result("Second?"),
      at: new Date("2026-12-19T10:00:00Z"),
    });
    const row = getCvCheck(db, "master")!;
    expect(row.inputHash).toBe("bbb");
    expect(row.result.bullets[0]!.question).toBe("Second?");
    expect(row.checkedAt.toISOString()).toBe("2026-12-19T10:00:00.000Z");
    expect(getCvCheck(db, "frontend-lead")).toBeNull();
  });

  it("marks a result out of date when the current input hash differs", () => {
    const db = memoryDb();
    saveCvCheck(db, { documentId: "master", inputHash: "aaa", result: result(null) });
    saveCvCheck(db, { documentId: "frontend-lead", inputHash: "ccc", result: result(null) });
    const rows = cvChecksFor(db, { master: "aaa", "frontend-lead": "changed", other: "x" });
    expect(rows["master"]?.outOfDate).toBe(false);
    expect(rows["frontend-lead"]?.outOfDate).toBe(true);
    expect(rows["other"]).toBeUndefined();
    expect(cvChecksFor(db, {})).toEqual({});
  });

  it("forgets a deleted variant's check", () => {
    const db = memoryDb();
    saveCvCheck(db, { documentId: "frontend-lead", inputHash: "a", result: result(null) });
    deleteCvCheck(db, "frontend-lead");
    expect(getCvCheck(db, "frontend-lead")).toBeNull();
  });
});
