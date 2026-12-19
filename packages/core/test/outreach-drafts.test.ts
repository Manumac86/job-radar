import { describe, expect, it } from "vitest";
import {
  CONNECTION_NOTE_CHARS,
  FakeLlmClient,
  OUTREACH_MESSAGE_WORDS,
  buildOutreachPrompt,
  capChars,
  capWords,
  draftOutreach,
  fillName,
  wordCount,
  type OutreachPromptInput,
} from "../src/index";
import { loadSeedProfile } from "./seed-profile";

const profile = loadSeedProfile();
const input: OutreachPromptInput = {
  audience: "decision_maker",
  companyName: "Contoso",
  company: null,
  offer: null,
};

describe("outreach drafts (company-people-outreach D6, D7)", () => {
  it("the prompt input has no person, and no person's name reaches the model", async () => {
    // The type has no field for a person; a stray one would fail to compile.
    // @ts-expect-error person is not part of the prompt input
    const withPerson: OutreachPromptInput = { ...input, person: { name: "Jane Roe" } };
    expect(buildOutreachPrompt(profile, withPerson)).not.toMatch(/Jane|Roe/);
    const client = new FakeLlmClient([
      {
        connection_note: "Hi [NAME], I build agentic RAG.",
        message: "Hi [NAME], short note.",
        verify_before_sending: [],
      },
    ]);
    const out = await draftOutreach({ client }, profile, input);
    const sent = client.requests[0];
    expect(`${sent?.system}\n${sent?.prompt}`).not.toMatch(/Jane|Roe/);
    expect(sent?.prompt).toContain("There is no open role");
    expect(out.connectionNote).toBe("Hi [NAME], I build agentic RAG.");
    expect(fillName(out.message, "Jane Roe")).toBe("Hi Jane, short note.");
  });

  it("caps the note at 300 characters and the message at 120 words, at a sentence", async () => {
    const sentence = "I lead frontend work on agentic RAG products for analytics teams. ";
    const client = new FakeLlmClient([
      {
        connection_note: sentence.repeat(8),
        message: sentence.repeat(20),
        verify_before_sending: [],
      },
    ]);
    const out = await draftOutreach({ client }, profile, input);
    expect(out.connectionNote.length).toBeLessThanOrEqual(CONNECTION_NOTE_CHARS);
    expect(out.connectionNote.endsWith(".")).toBe(true);
    expect(wordCount(out.message)).toBeLessThanOrEqual(OUTREACH_MESSAGE_WORDS);
    expect(out.shortened).toBe(true);
    expect(capChars("One. Two.", 300)).toEqual({ text: "One. Two.", cut: false });
    expect(capWords("word ".repeat(200), 10).text.endsWith("…")).toBe(true);
  });

  it("an ungrounded figure becomes [VERIFY: …] and is listed", async () => {
    const client = new FakeLlmClient([
      {
        connection_note: "Hi [NAME], I cut costs by 73% at my last role.",
        message: "Hi [NAME], I grew revenue 4x.",
        verify_before_sending: [],
      },
    ]);
    const out = await draftOutreach({ client }, profile, input);
    expect(out.connectionNote).toContain("[VERIFY: 73%]");
    expect(out.verify).toContain("Figure not in your CV: 73%");
  });
});
