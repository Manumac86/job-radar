// JOB_RADAR_TEST_MODE=1 (UI tests only): no network sources, no real LLM, no schedules.
import {
  NO_ELIGIBILITY_SIGNALS,
  FakeLlmClient,
  FakeResearchClient,
  SAMPLE_INTERVIEW_PREP,
  SAMPLE_LEARNING_OPS,
  SAMPLE_RESEARCH,
  normalizeSourceUrl,
  type EligibilitySignals,
  type ModelScore,
  uniformSubScores,
} from "@job-radar/core";
import {
  registerAdapter,
  type ImapAccount,
  type PageReader,
  type ReadOnlyImap,
  type SourceAdapter,
} from "@job-radar/sources";

/** No network in test mode: every mailbox is an empty INBOX holding 3 messages; a host
 *  containing "invalid" refuses the login, so the UI can show the error. */
function fakeMailbox(account: ImapAccount): ReadOnlyImap {
  return {
    async connect() {
      if (account.host.includes("invalid")) {
        throw Object.assign(new Error("Command failed"), { authenticationFailed: true });
      }
    },
    // INBOX holds 3 messages and "job-alerts" 5; any other folder does not exist.
    async mailboxOpen(path) {
      if (path === "INBOX") return { uidValidity: 1, exists: 3 };
      if (path === "job-alerts") return { uidValidity: 1, exists: 5 };
      throw Object.assign(new Error("Command failed"), { serverResponseCode: "NONEXISTENT" });
    },
    async search() {
      return [];
    },
    async *fetch() {},
    async fetchOne() {
      return false;
    },
    async logout() {},
    close() {},
  };
}

/**
 * Eligibility signals for fictional offers (work-eligibility 2.6), read from the offer block of
 * the prompt like the real model would: sponsorship, relocation, a stated right-to-work
 * requirement, a US or UK location, or a worldwide scope. Evidence quotes the matching sentence.
 */
export function testModeEligibility(prompt: string): EligibilitySignals {
  const offerBlock = prompt.split("Offer to evaluate")[1] ?? "";
  const sentences = offerBlock.split(/(?<=[.!?])\s+|\n/).map((x) => x.trim());
  const quote = (re: RegExp) => sentences.filter((x) => re.test(x)).slice(0, 1);
  const location = /^Location: (.*?);/m.exec(offerBlock)?.[1] ?? "";
  const signals: EligibilitySignals = { ...NO_ELIGIBILITY_SIGNALS, restricted_to: [] };
  const uk =
    /\b(London|United Kingdom|UK)\b/.test(location) || /right to work in the UK/i.test(offerBlock);
  const us = /\b(San Francisco|New York|United States|USA|, CA)\b/.test(location);
  if (uk) signals.job_countries = ["United Kingdom"];
  if (us) signals.job_countries = ["United States"];
  if (/right to work in the UK/i.test(offerBlock)) signals.restricted_to = ["UK"];
  if (/visa sponsorship (is )?available/i.test(offerBlock)) signals.sponsorship = "offered";
  if (/relocation (support|package)/i.test(offerBlock)) signals.relocation_support = true;
  if (/hire anywhere|work from anywhere/i.test(offerBlock)) signals.remote_scope = "worldwide";
  // Like the real model: the sentence that supports the status, sponsorship first.
  signals.evidence = [
    ...quote(/sponsor|relocation/i),
    ...quote(/right to work|anywhere|authori[sz]ed/i),
  ].slice(0, 2);
  return signals;
}

/**
 * Fictional must-haves (recruiter-lens-fit 1.5): TypeScript, met with words from the example CV,
 * and "Kubernetes in production", missing, when the offer mentions Kubernetes.
 */
export function testModeRequirements(prompt: string): ModelScore["critical_requirements"] {
  const offerBlock = prompt.split("Offer to evaluate")[1] ?? "";
  return [
    { requirement: "TypeScript", status: "met", evidence: "TypeScript" },
    ...(/kubernetes/i.test(offerBlock)
      ? [{ requirement: "Kubernetes in production", status: "missing" as const, evidence: null }]
      : []),
  ];
}

/** With CV variants in the prompt, recommend the first one (cv-variants), like the real model. */
function testModeCv(prompt: string) {
  const block = prompt.split("CV variants (trusted")[1];
  const id = block ? /^\[([a-z0-9-]+)\] /m.exec(block)?.[1] : undefined;
  return id
    ? {
        cv: {
          recommended: id,
          reason: "Test-mode recommendation: this version leads with the offer's focus.",
          gaps: ["Kubernetes"],
        },
      }
    : {};
}

export const TEST_MODE = process.env["JOB_RADAR_TEST_MODE"] === "1";

const fakeAdapter: SourceAdapter = {
  type: "fake",
  label: "Test source",
  defaultIntervalMinutes: 60,
  async fetchOffers(ctx) {
    ctx.log("fake source: 2 offers");
    await new Promise((r) => setTimeout(r, 400));
    return [1, 2].map((i) => ({
      sourceId: ctx.sourceId,
      externalId: `fake-${i}`,
      sourceUrl: `https://jobs.example.invalid/fake-${i}`,
      title: i === 1 ? "Senior AI Engineer (test)" : "Fractional CTO (test)",
      companyName: `Test Company ${i}`,
      remotePolicy: "remote" as const,
      description: "Agentic RAG with TypeScript and Next.js.",
    }));
  },
};

/** No network in test mode: every public https page "reads" as a short static text. */
function fakePageReader(): PageReader {
  const readUrls = new Set<string>();
  return {
    readUrls,
    async read(url) {
      const n = normalizeSourceUrl(url);
      if (!n || !url.startsWith("https://"))
        throw new Error("Only public https pages in test mode");
      readUrls.add(n);
      return { url, title: "Test page", text: "About the company (test mode).", truncated: false };
    },
  };
}

export function setupTestMode(): {
  llmClient: FakeLlmClient;
  researchClient: FakeResearchClient;
  newPageReader: () => PageReader;
  mailConnect: (account: ImapAccount) => ReadOnlyImap;
  boardFetch: typeof fetch;
} | null {
  if (!TEST_MODE) return null;
  registerAdapter(fakeAdapter);
  const llmClient = new FakeLlmClient([], (req) =>
    req.schemaName === "interview_prep"
      ? SAMPLE_INTERVIEW_PREP
      : req.schemaName === "learned_preferences"
        ? SAMPLE_LEARNING_OPS([...req.prompt.matchAll(/^Offer #(\d+):/gm)].map((m) => Number(m[1])))
        : req.schemaName === "reply_classification"
          ? {
              application_id: null,
              category: "other",
              confidence: "low",
              summary: "Test-mode classification.",
              next_step: null,
              interview: null,
            }
          : req.schemaName === "imported_offer"
            ? {
                is_job_offer: true,
                title: "Founding AI Engineer",
                company: "Imported Labs",
                location: "Remote (Europe)",
                remote_policy: "remote",
                engagement_type: "full-time",
                compensation_text: null,
              }
            : req.schemaName === "story_suggestions"
              ? testModeStories(req.prompt)
              : req.schemaName === "cv_check"
                ? testModeCvCheck(req.prompt)
                : req.schemaName === "hiring_post"
                  ? testModeHiringPost(req.prompt)
                  : req.schemaName === "outreach_draft"
                    ? {
                        connection_note:
                          "Hi [NAME], I build agentic RAG products in TypeScript and would value a short chat about your team.",
                        message:
                          "Hi [NAME],\n\nI lead frontend work on agentic RAG products and follow what your team ships. Would you have 15 minutes for a short call about where engineering is heading?\n\nThanks!",
                        verify_before_sending: [],
                      }
                    : req.kind === "drafting"
                      ? {
                          message:
                            "Test-mode draft: I led the frontend of an agentic RAG analytics platform and would like to help.",
                          screening_answers: [],
                          suggested_rate: {
                            amount: 90,
                            currency: "EUR",
                            period: "hour",
                            reasoning: "Test mode.",
                          },
                          verify_before_sending: [],
                          claims: [
                            {
                              claim: "Led the frontend of an agentic RAG platform",
                              cv_line: "RAG, LLM integration, evaluations",
                            },
                          ],
                        }
                      : {
                          overall: 84,
                          summary: "Test-mode score: strong overlap with your agentic RAG work.",
                          // Quotes are checked against the offer and the CV like a real score (D2).
                          reasons: [
                            {
                              text: "The offer asks for TypeScript, your main language.",
                              source: "offer",
                              quote: "TypeScript",
                            },
                            {
                              text: "Your CV shows LLM work with evaluations.",
                              source: "cv",
                              quote: "LLM integration, evaluations",
                            },
                          ],
                          red_flags: [],
                          service_lines: ["agentic-rag"],
                          // Sub-scores 79 and TypeScript met: Job Radar's weighted overall is 84.
                          ...uniformSubScores(79),
                          critical_requirements: testModeRequirements(req.prompt),
                          is_leadership: false,
                          eligibility: testModeEligibility(req.prompt),
                          company: { stage: "unknown", engineering_team_size: null },
                          ...testModeCv(req.prompt),
                        },
  );
  return {
    llmClient,
    researchClient: new FakeResearchClient([], SAMPLE_RESEARCH),
    newPageReader: fakePageReader,
    mailConnect: fakeMailbox,
    boardFetch: fakeBoardFetch,
  };
}

/**
 * Public job boards in test mode (ats-target-companies D3): a board whose slug starts with "gone"
 * answers 404; any other answers with three fictional open roles, in every ATS's shape.
 */
const SCORED_TEXT = "Remote role building React and TypeScript product features with LLM tools.";

const fakeBoardFetch = (async (input: string | URL | Request) => {
  const url = String(input);
  if (/\/gone[^/?]*(?:[/?]|$)/.test(url)) return new Response("not found", { status: 404 });
  // Only the "jr-scored" board answers with roles the pre-filter accepts, so a UI test can follow
  // a run through to scoring without filling the shared test database (gate 5 follow-up, A-0059).
  const scored = url.includes("jr-scored");
  const jobs = [1, 2, 3].map((n) => ({
    id: `t${n}`,
    title: `Fictional Engineer ${n}`,
    shortcode: `T${n}`,
    url: `https://jobs.example/t${n}`,
    hostedUrl: `https://jobs.example/t${n}`,
    absolute_url: `https://jobs.example/t${n}`,
    jobUrl: `https://jobs.example/t${n}`,
    text: `Fictional Engineer ${n}`,
    location: { name: "Remote" },
    content: scored ? `<p>${SCORED_TEXT}</p>` : "",
    ...(scored ? { descriptionPlain: SCORED_TEXT } : {}),
    updated_at: "2026-12-01T00:00:00Z",
    publishedAt: "2026-12-01T00:00:00Z",
    createdAt: 1764547200000,
  }));
  // Ashby reads the location as text.
  const shaped = url.includes("ashbyhq")
    ? jobs.map((j) => ({ ...j, location: "Remote", isRemote: true, employmentType: "FullTime" }))
    : jobs;
  const body = url.includes("lever.co") ? shaped : { jobs: shaped };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}) as typeof fetch;

/**
 * CV checks in test mode (cv-checks 3.1): one question per numbered bullet, with no figure, and
 * no contradictions.
 */
function testModeCvCheck(prompt: string) {
  const list = prompt.split("Checked CV")[0] ?? "";
  return {
    questions: [...list.matchAll(/^(\d+)\. /gm)].map((m) => ({
      bullet: Number(m[1]),
      question: "Which result did this work have, and for how many people?",
    })),
    // A variant titled "Frontend Lead" against the example master CV's "Full-Stack Engineer".
    contradictions:
      prompt.includes('Master CV (source "master")') &&
      (prompt.split("Master CV (source")[0] ?? "").includes("Frontend Lead")
        ? [
            {
              field: "title",
              cv_quote: "Frontend Lead",
              other_quote: "Full-Stack Engineer",
              source: "master",
              note: "Test mode: the master CV gives another title.",
            },
          ]
        : [],
  };
}

/**
 * Hiring posts in test mode (linkedin-post-leads 3.1): "<Company> is hiring a <Title> and a
 * <Title>, <location>." gives the company and its roles; "growing the <Company> engineering
 * team" gives the company alone. Links in the text become application links.
 */
function testModeHiringPost(prompt: string) {
  const hiring = /([A-Z][\w]*) is hiring (.+?)(?:, ([^.]+))?\./.exec(prompt);
  const growing = /growing the ([A-Z][\w]*) /.exec(prompt);
  const apply = /https:\/\/jobs\.[^\s<]+/.exec(prompt)?.[0] ?? null;
  const titles = hiring?.[2]
    ? hiring[2].split(/ and /).map((t) => t.replace(/^(a|an) /i, "").trim())
    : [];
  return {
    company: hiring?.[1] ?? growing?.[1] ?? null,
    company_website: null,
    other_companies: false,
    roles: titles.map((title, i) => ({
      title,
      location: hiring?.[3] ?? null,
      apply_url: i === 0 ? apply : null,
    })),
  };
}

/** Test mode picks the first two stories in the prompt: one with a CV line, one with an invented one. */
function testModeStories(prompt: string) {
  const ids = [...prompt.matchAll(/^- id: (\S+)$/gm)].map((m) => m[1] ?? "");
  const cvLine = /^- (.+)$/m.exec(prompt.split("Candidate CV")[1] ?? "")?.[1] ?? null;
  return {
    suggestions: ids.slice(0, 2).map((id, i) => ({
      story_id: id,
      requirement: i === 0 ? "Leads a migration under a deadline" : "Raises the testing bar",
      cv_line: i === 0 ? cvLine : "Not a line of the CV.",
    })),
  };
}
