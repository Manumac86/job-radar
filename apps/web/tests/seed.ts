// Seeds an isolated test database for the UI tests (never the real data/ directory).
import {
  addTargetCompany,
  updateCompany,
  addPersonToOffer,
  addNote,
  addTimelineEvent,
  createApplication,
  createPerson,
  type PersonFields,
  createDraft,
  insertApplicationEmail,
  insertPortalApplication,
  transitionForPortal,
  updatePortalApplication,
  moveStage,
  transitionForEmail,
  updateApplicationEmail,
  insertOffer,
  openDatabase,
  recordScore,
  setScoreStatus,
  setTriage,
  upsertCompany,
  upsertSource,
  createNotification,
} from "@job-radar/db";
import { DEFAULT_SCORE_WEIGHTS, SCORING_VERSION } from "@job-radar/core";
import { cpSync, mkdirSync, rmSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const dataDir = process.env["JOB_RADAR_DATA_DIR"];
if (!dataDir || !dataDir.includes("job-radar-ui-test"))
  throw new Error("Refusing to seed outside a UI-test data dir");
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(join(dataDir, "profile"), { recursive: true });
const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");
for (const f of ["cv.md", "preferences.yaml", "companies.yaml"])
  cpSync(join(seedDir, f), join(dataDir, "profile", f));
// A fictional Ashby board whose test-mode roles pass the pre-filter, so a run reaches scoring.
appendFileSync(
  join(dataDir, "profile", "companies.yaml"),
  "\n  - { name: Scored Fictional, ats: ashby, slug: jr-scored-board }\n",
);

const db = openDatabase();
upsertSource(db, { id: "ashby", type: "ashby", name: "Ashby job boards", enabled: true });
upsertSource(db, { id: "remoteok", type: "remoteok", name: "RemoteOK", enabled: false });
upsertSource(db, { id: "fake", type: "fake", name: "Test source", enabled: true });
upsertSource(db, { id: "upwork", type: "upwork", name: "Upwork (logged-in)", requiresLogin: true });
upsertSource(db, {
  id: "simpleapply",
  type: "simpleapply",
  name: "SimpleApply (logged-in)",
  requiresLogin: true,
});

const offers: [
  string,
  string,
  number,
  "strong" | "possible" | "weak",
  "contract" | "full-time",
  string,
][] = [
  ["Contract AI Engineer", "Northwind", 90, "strong", "contract", "ashby"],
  ["Staff Frontend Engineer", "Contoso", 85, "strong", "full-time", "ashby"],
  ["RAG Consultant", "Fabrikam", 70, "possible", "contract", "remoteok"],
  ["PHP Maintainer", "Litware", 40, "weak", "contract", "remoteok"],
  ["Fractional CTO", "Tailspin", 82, "strong", "contract", "ashby"],
  // Dismissed in learning.spec.ts.
  ["Blockchain Engineer", "Chainlab", 64, "possible", "full-time", "ashby"],
  ["Web3 Backend Engineer", "Tokenly", 62, "possible", "full-time", "ashby"],
  // Shortlisted for cv-variants.spec.ts (CV recommendation, draft and CV sent).
  ["Head of Platform", "Woodgrove", 66, "possible", "full-time", "ashby"],
];
offers.forEach(([title, company, score, cls, engagement, source], i) => {
  const c = upsertCompany(db, {
    name: company,
    normalizedName: company.toLowerCase(),
    // Researched in research.spec.ts (the test-mode agent reads the company site). Its offer
    // is dismissed by then, so the rescore after research leaves other specs' scores alone.
    website: company === "Tokenly" ? "https://tokenly.example" : null,
  });
  const offer = insertOffer(db, {
    sourceId: source,
    externalId: `seed-${i}`,
    sourceUrl: `https://jobs.example.invalid/${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: c.id,
    companyName: company,
    remotePolicy: "remote",
    engagementType: engagement,
    compMin: 9000,
    compMax: 9000,
    compCurrency: "EUR",
    compPeriod: "hour",
    rateUnknown: false,
    description: `${title} at ${company}. Agentic RAG, TypeScript and Next.js.`,
    postedAt: new Date(Date.now() - i * 86_400_000),
    // Imported from a LinkedIn link: a long company URL in the metadata (offer-detail.spec.ts).
    ...(title === "Contract AI Engineer"
      ? {
          companyMeta: {
            via: "LinkedIn link",
            linkedin:
              "https://es.linkedin.com/company/northwind-consulting-and-engineering-services",
            seniority_level: "Mid-Senior level",
          },
        }
      : {}),
  });
  recordScore(db, {
    offerId: offer.id,
    overall: score,
    // A preferred-region bonus on one offer (preferred-regions.spec.ts).
    ...(company === "Fabrikam"
      ? { modelOverall: score - 5, regionBonus: 5, preferredRegion: "Spain" }
      : { modelOverall: score }),
    skillsFit: score,
    seniorityFit: score,
    rateFit: 80,
    locationFit: 90,
    engagementFit: 80,
    scoreClass: cls,
    rationale: `Seeded rationale for ${title}.`,
    // Sourced reasons on one offer (cited-generated-text, offer-detail.spec.ts); the others show
    // their rationale alone, as scores before version 4 do.
    ...(title === "Contract AI Engineer"
      ? {
          reasons: [
            {
              text: "The offer asks for agentic RAG in TypeScript.",
              source: "offer" as const,
              quote: "Agentic RAG, TypeScript and Next.js",
            },
            {
              text: "Your CV shows LLM integration work.",
              source: "cv" as const,
              quote: "RAG, LLM integration, evaluations",
            },
            { text: "The team size is not stated.", source: "offer" as const, quote: null },
          ],
        }
      : {}),
    redFlags: [],
    serviceLines: ["agentic-rag"],
    scoringVersion: SCORING_VERSION,
    eligibility: "eligible",
    market: "rest_of_europe",
    model: "seed",
  });
  if (i === 1) createApplication(db, { offerId: offer.id });
  if (title === "Head of Platform") setTriage(db, offer.id, "shortlisted");
  if (i === 0) {
    createDraft(db, {
      offerId: offer.id,
      message: "Hello Northwind, I led the frontend of an agentic RAG platform.",
      screeningAnswers: [],
      suggestedRate: {
        amount: 90,
        currency: "EUR",
        period: "hour",
        reasoning: "Within your target.",
      },
      verifyBeforeSending: ["Placeholder to fill: [portfolio link]"],
      claims: [
        {
          claim: "Led the frontend of an agentic RAG platform",
          cv_line: "RAG, LLM integration, evaluations",
        },
        { claim: "Managed a team of 25", cv_line: null },
      ],
      model: "seed",
    });
  }
});
// Work eligibility (work-eligibility.spec.ts): one fictional offer per status, and one scored
// before eligibility existed (version 1), which the "Rescore for eligibility" test rescores.
const eligibilityOffers = [
  {
    title: "UK Platform Engineer",
    company: "Albion Fictional",
    score: 30,
    cls: "weak",
    sentence: "You must have the right to work in the UK.",
    eligibility: "not_eligible",
    capReason: "right_to_work",
    redFlags: ["UK right to work required"],
    market: "uk",
    penalty: 0,
  },
  {
    title: "Relocation Staff Engineer",
    company: "Harbor Fictional",
    score: 72,
    cls: "possible",
    sentence: "Visa sponsorship available for this role.",
    eligibility: "sponsorship_available",
    capReason: null,
    redFlags: [],
    market: "uk",
    penalty: 0,
  },
  {
    title: "Bay Area Product Engineer",
    company: "Golden Fictional",
    score: 58,
    cls: "weak",
    sentence: "Our team works from San Francisco, CA.",
    eligibility: "likely_not_eligible",
    capReason: null,
    redFlags: ["Likely US/Canada only"],
    market: "us_canada",
    penalty: 20,
  },
  {
    title: "Legacy Scored Engineer",
    company: "Oldcorp Fictional",
    score: 45,
    cls: "weak",
    sentence: "Remote role.",
    eligibility: null,
    capReason: null,
    redFlags: [],
    market: null,
    penalty: 0,
  },
] as const;
eligibilityOffers.forEach((e, i) => {
  const c = upsertCompany(db, { name: e.company, normalizedName: e.company.toLowerCase() });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: `seed-eligibility-${i}`,
    sourceUrl: `https://jobs.example.invalid/eligibility-${i}`,
    title: e.title,
    normalizedTitle: e.title.toLowerCase(),
    companyId: c.id,
    companyName: e.company,
    remotePolicy: "remote",
    engagementType: "full-time",
    description: `${e.title} at ${e.company}. ${e.sentence} TypeScript and React.`,
  });
  recordScore(db, {
    offerId: offer.id,
    overall: e.score,
    modelOverall: e.score + e.penalty,
    skillsFit: 70,
    seniorityFit: 70,
    rateFit: 50,
    locationFit: 40,
    engagementFit: 80,
    scoreClass: e.cls,
    rationale: `Seeded rationale for ${e.title}.`,
    redFlags: [...e.redFlags],
    serviceLines: [],
    ...(e.eligibility
      ? {
          scoringVersion: SCORING_VERSION,
          eligibility: e.eligibility,
          eligibilityEvidence: [e.sentence],
          market: e.market,
          capReason: e.capReason,
          eligibilityPenalty: e.penalty,
        }
      : {}),
    model: "seed",
  });
});

// Apply gate (apply-gate.spec.ts): a low score with a missing must-have, marked as applied
// there with a reason.
{
  const c = upsertCompany(db, { name: "Wagerline", normalizedName: "wagerline" });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: "seed-apply-gate",
    sourceUrl: "https://jobs.example.invalid/apply-gate",
    title: "Long Shot Engineer",
    normalizedTitle: "long shot engineer",
    companyId: c.id,
    companyName: "Wagerline",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: "Go services. Rust in production required.",
  });
  recordScore(db, {
    offerId: offer.id,
    overall: 55,
    modelOverall: 55,
    skillsFit: 55,
    seniorityFit: 60,
    rateFit: 80,
    locationFit: 80,
    engagementFit: 80,
    criticalRequirements: [
      { requirement: "Rust in production", status: "missing", evidence: null },
      { requirement: "Go services", status: "partial", evidence: null },
    ],
    criticalCoverage: 25,
    scoreClass: "weak",
    rationale: "Seeded rationale for Long Shot Engineer.",
    redFlags: [],
    serviceLines: [],
    scoringVersion: SCORING_VERSION,
    eligibility: "eligible",
    market: "rest_of_europe",
    model: "seed",
  });
}

// Recruiter lens (recruiter-lens.spec.ts): a version-3 score with must-haves, recomputed when
// the weights change. Sub-scores 80, coverage 50: (25 × 50 + 75 × 80) ÷ 100 = 73.
{
  const c = upsertCompany(db, { name: "Keel Fictional", normalizedName: "keel fictional" });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: "seed-recruiter-lens",
    sourceUrl: "https://jobs.example.invalid/recruiter-lens",
    title: "Weighted Platform Engineer",
    normalizedTitle: "weighted platform engineer",
    companyId: c.id,
    companyName: "Keel Fictional",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: "TypeScript platform work. Kubernetes in production required.",
  });
  recordScore(db, {
    offerId: offer.id,
    overall: 73,
    modelOverall: 85,
    skillsFit: 80,
    seniorityFit: 80,
    rateFit: 80,
    locationFit: 80,
    engagementFit: 80,
    transferableFit: 80,
    domainFit: 80,
    criticalRequirements: [
      { requirement: "TypeScript", status: "met", evidence: "TypeScript" },
      { requirement: "Kubernetes in production", status: "missing", evidence: null },
    ],
    criticalCoverage: 50,
    weights: DEFAULT_SCORE_WEIGHTS,
    scoreClass: "possible",
    rationale: "Seeded rationale for Weighted Platform Engineer.",
    redFlags: ["Missing: Kubernetes in production"],
    // One variant gap repeats the missing must-have, the other is new (recruiter-lens.spec.ts).
    cvGaps: ["Kubernetes", "Terraform"],
    serviceLines: [],
    scoringVersion: SCORING_VERSION,
    eligibility: "eligible",
    market: "rest_of_europe",
    model: "seed",
  });
}

{
  const c = upsertCompany(db, { name: "Steady Fictional", normalizedName: "steady fictional" });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: "seed-recruiter-lens-met",
    sourceUrl: "https://jobs.example.invalid/recruiter-lens-met",
    title: "Complete Match Engineer",
    normalizedTitle: "complete match engineer",
    companyId: c.id,
    companyName: "Steady Fictional",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: "TypeScript and React.",
  });
  recordScore(db, {
    offerId: offer.id,
    overall: 85,
    modelOverall: 85,
    skillsFit: 80,
    seniorityFit: 80,
    rateFit: 80,
    locationFit: 80,
    engagementFit: 80,
    transferableFit: 80,
    domainFit: 80,
    criticalRequirements: [
      { requirement: "TypeScript", status: "met", evidence: "TypeScript" },
      { requirement: "React", status: "met", evidence: "React" },
    ],
    criticalCoverage: 100,
    weights: DEFAULT_SCORE_WEIGHTS,
    scoreClass: "strong",
    rationale: "Seeded rationale for Complete Match Engineer.",
    redFlags: [],
    serviceLines: [],
    scoringVersion: SCORING_VERSION,
    eligibility: "eligible",
    market: "rest_of_europe",
    model: "seed",
  });
  // Added from Claude Desktop through the MCP server (mcp.spec.ts).
  addNote(db, offer.id, "Strong match for the platform team.", "claude-desktop");
}

// Replies for mail.spec.ts (application-emails): two applications at one fictional company,
// one already moved by an email (with Undo) and one suggestion that could be either.
const adatum = upsertCompany(db, {
  name: "Adatum",
  normalizedName: "adatum",
  website: "https://adatum.example",
});
const adatumApps = ["Platform Engineer", "Data Platform Engineer"].map((title, i) => {
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: `seed-adatum-${i}`,
    sourceUrl: `https://jobs.example.invalid/adatum-${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: adatum.id,
    companyName: "Adatum",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: `${title} at Adatum.`,
  });
  return createApplication(db, {
    offerId: offer.id,
    at: new Date(Date.now() - (5 - i) * 86_400_000),
  });
});
const [platform, dataPlatform] = adatumApps as [
  (typeof adatumApps)[number],
  (typeof adatumApps)[number],
];
const invite = insertApplicationEmail(db, {
  messageId: "<invite-1@adatum.example>",
  folder: "INBOX",
  receivedAt: new Date(Date.now() - 3_600_000),
  fromName: "Dana at Adatum",
  fromAddress: "dana@adatum.example",
  subject: "Platform Engineer: next steps",
  excerpt: "We'd like to schedule a screening call.",
  candidates: [platform.id, dataPlatform.id],
  status: "queued",
});
if (!invite) throw new Error("seed: invite email");
moveStage(db, platform.id, "screening_call", {
  note: "From email",
  source: "email",
  emailId: invite.id,
});
updateApplicationEmail(db, invite.id, {
  applicationId: platform.id,
  category: "interview_invitation",
  confidence: "high",
  summary: "Invites you to a screening call next week.",
  status: "auto_applied",
  result: {
    reply: {
      applicationId: platform.id,
      category: "interview_invitation",
      confidence: "high",
      summary: "Invites you to a screening call next week.",
      nextStep: null,
      interview: { kind: "screening", scheduledAt: null, timeZone: null, link: null },
      issues: [],
    },
    decision: { action: "auto", targetStage: "screening_call", reasons: [] },
  },
  undo: {
    previousStage: "applied",
    targetStage: "screening_call",
    transitionId: transitionForEmail(db, invite.id)?.id ?? null,
    previousNextStep: null,
    nextStepId: null,
    nextStep: null,
    interviewId: null,
    interviewScheduledAt: null,
    previousFirstResponseAt: null,
  },
});
addTimelineEvent(db, {
  offerId: platform.offerId,
  applicationId: platform.id,
  kind: "email",
  message: "Email from Dana at Adatum: Invites you to a screening call next week.",
  data: { emailId: invite.id, status: "auto_applied" },
});
insertApplicationEmail(db, {
  messageId: "<task-1@adatum.example>",
  folder: "INBOX",
  receivedAt: new Date(Date.now() - 1_800_000),
  fromName: "Adatum Hiring",
  fromAddress: "jobs@adatum.example",
  subject: "Your take-home assignment",
  excerpt: "Here is the take-home assignment for your application.",
  candidates: [dataPlatform.id, platform.id],
  category: "take_home",
  confidence: "medium",
  summary: "Sends a take-home assignment due in a week.",
  status: "suggested",
  result: {
    reply: {
      applicationId: null,
      category: "take_home",
      confidence: "medium",
      summary: "Sends a take-home assignment due in a week.",
      nextStep: { description: "Submit the take-home", dueAt: null },
      interview: null,
      issues: [],
    },
    decision: {
      action: "suggest",
      targetStage: null,
      reasons: ["medium confidence", "not sure which application it is about"],
    },
  },
});

// MyGreenhouse statuses (mygreenhouse-source): one automatic rejection, one suggestion.
const fourth = upsertCompany(db, { name: "Fourth Coffee", normalizedName: "fourth coffee" });
const [moved, inactive] = ["Backend Engineer", "Integrations Engineer"].map((title, i) => {
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: `fourthcoffee:43000000${i}`,
    sourceUrl: `https://job-boards.greenhouse.io/fourthcoffee/jobs/43000000${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: fourth.id,
    companyName: "Fourth Coffee",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: `${title} at Fourth Coffee.`,
  });
  return createApplication(db, { offerId: offer.id, at: new Date(Date.now() - 4 * 86_400_000) });
}) as [ReturnType<typeof createApplication>, ReturnType<typeof createApplication>];
const seen = new Date(Date.now() - 2 * 3_600_000);
const rejectedRow = insertPortalApplication(db, {
  source: "mygreenhouse",
  portalId: "200000001",
  jobKey: "fourthcoffee:430000000",
  company: "Fourth Coffee",
  title: "Backend Engineer",
  url: "https://job-boards.greenhouse.io/fourthcoffee/jobs/430000000",
  applicationId: moved.id,
  lastStatus: "Rejected",
  statusSeenAt: seen,
  category: "rejection",
  status: "auto_applied",
  pending: { targetStage: "rejected", reasons: [] },
});
moveStage(db, moved.id, "rejected", {
  note: "From MyGreenhouse",
  source: "greenhouse",
  portalApplicationId: rejectedRow.id,
});
updatePortalApplication(db, rejectedRow.id, {
  undo: {
    previousStage: "applied",
    targetStage: "rejected",
    transitionId: transitionForPortal(db, rejectedRow.id)?.id ?? null,
    previousNextStep: null,
    nextStepId: null,
    nextStep: null,
    interviewId: null,
    interviewScheduledAt: null,
    previousFirstResponseAt: null,
  },
});
const inactiveRow = insertPortalApplication(db, {
  source: "mygreenhouse",
  portalId: "200000002",
  jobKey: "fourthcoffee:430000001",
  company: "Fourth Coffee",
  title: "Integrations Engineer",
  url: "https://job-boards.greenhouse.io/fourthcoffee/jobs/430000001",
  applicationId: inactive.id,
  lastStatus: "inactive",
  statusSeenAt: seen,
  category: "closed",
  status: "suggested",
  pending: {
    targetStage: "rejected",
    reasons: ["Greenhouse only says the application is inactive: rejected, or the job closed"],
  },
});
for (const [app, row, suffix] of [
  [moved, rejectedRow, ""],
  [inactive, inactiveRow, " (suggestion)"],
] as const)
  addTimelineEvent(db, {
    offerId: app.offerId,
    applicationId: app.id,
    kind: "portal_status",
    message: `MyGreenhouse: ${row.lastStatus}${suffix}`,
    data: { portalApplicationId: row.id, status: row.status },
    at: seen,
  });

// Notes and people (people.spec.ts): two offers at one company without an application, and one
// with an application for the pipeline drawer.
const proseware = upsertCompany(db, { name: "Proseware", normalizedName: "proseware" });
const prosewareOffers = [
  "Data Platform Engineer",
  "ML Platform Engineer",
  "Solutions Architect",
].map((title, i) =>
  insertOffer(db, {
    sourceId: "ashby",
    externalId: `proseware-${i}`,
    sourceUrl: `https://jobs.example.invalid/proseware/${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: proseware.id,
    companyName: "Proseware",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: `${title} at Proseware.`,
  }),
);
createApplication(db, { offerId: prosewareOffers[2]!.id });

// People directory (people-directory.spec.ts): Wingtip offers, an agency recruiter on no offer
// yet, a duplicate pair to merge and a person to delete.
const wingtip = upsertCompany(db, { name: "Wingtip", normalizedName: "wingtip" });
const [wingtipFrontend, wingtipQa] = ["Frontend Engineer", "QA Engineer"].map((title, i) =>
  insertOffer(db, {
    sourceId: "ashby",
    externalId: `wingtip-${i}`,
    sourceUrl: `https://jobs.example.invalid/wingtip/${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: wingtip.id,
    companyName: "Wingtip",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: `${title} at Wingtip.`,
  }),
);
const person = (name: string, extra: Partial<PersonFields> = {}): PersonFields => ({
  name,
  role: null,
  linkedinUrl: null,
  email: null,
  phone: null,
  other: null,
  note: null,
  ...extra,
});
createPerson(
  db,
  person("Rita Agent", {
    role: "Recruiter",
    company: "Northwind Talent",
    linkedinUrl: "https://www.linkedin.com/in/rita-agent-example",
  }),
);
addPersonToOffer(
  db,
  wingtipFrontend!.id,
  person("Pat Kim", {
    role: "Hiring manager",
    linkedinUrl: "https://www.linkedin.com/in/pat-kim-example",
  }),
);
addPersonToOffer(db, wingtipQa!.id, person("P. Kim", { email: "pat@wingtip.example" }));
addPersonToOffer(db, wingtipFrontend!.id, person("Lou Gray", { role: "Engineer" }));

// Target companies (target-companies, companies.spec.ts): the planned 60, split by market,
// with no offers; one UK company gives no sponsorship.
const markets = [
  ...Array<"remote_home">(30).fill("remote_home"),
  ...Array<"uk">(20).fill("uk"),
  ...Array<"switzerland">(10).fill("switzerland"),
];
markets.forEach((market, i) => {
  const name = `Aimco ${String(i + 1).padStart(2, "0")}`;
  const { company } = addTargetCompany(db, { name, normalizedName: name.toLowerCase(), market });
  if (i === 30)
    updateCompany(db, company.id, { sponsorship: "no", fit: 4, fitReason: "Strong product" });
});

// Reposts (conversations-and-reposts): one role posted twice, 20 days apart, under new ids.
{
  const c = upsertCompany(db, {
    name: "Repostline Fictional",
    normalizedName: "repostline fictional",
  });
  [
    ["Senior Frontend Engineer (React)", 25],
    ["Senior Frontend Engineer", 5],
  ].forEach(([title, daysAgo], i) => {
    const o = insertOffer(db, {
      sourceId: "ashby",
      externalId: `repostline-${i}`,
      sourceUrl: `https://jobs.example.invalid/repostline/${i}`,
      title: title as string,
      normalizedTitle: (title as string).toLowerCase(),
      companyId: c.id,
      companyName: "Repostline Fictional",
      remotePolicy: "remote",
      engagementType: "full-time",
      description: "Frontend work in React and TypeScript.",
    });
    db.$client
      .prepare("update offers set first_seen_at = ? where id = ?")
      .run(Date.now() - (daysAgo as number) * 86_400_000, o.id);
  });
}

// A failed rescore (rescore.spec.ts, A-0075): the offer keeps its earlier score, and the
// latest scoring of it failed. Weak and in a fictional company, so no other spec counts it.
{
  const c = upsertCompany(db, {
    name: "Faultline Fictional",
    normalizedName: "faultline fictional",
  });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: "seed-rescore-failed",
    sourceUrl: "https://jobs.example.invalid/rescore-failed",
    title: "Rescore Failed Engineer",
    normalizedTitle: "rescore failed engineer",
    companyId: c.id,
    companyName: "Faultline Fictional",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: "Rescore Failed Engineer at Faultline Fictional. TypeScript services.",
  });
  recordScore(db, {
    offerId: offer.id,
    overall: 52,
    modelOverall: 52,
    skillsFit: 55,
    seniorityFit: 55,
    rateFit: 50,
    locationFit: 80,
    engagementFit: 80,
    scoreClass: "weak",
    rationale: "Seeded rationale for Rescore Failed Engineer.",
    redFlags: [],
    serviceLines: [],
    scoringVersion: SCORING_VERSION,
    eligibility: "eligible",
    market: "rest_of_europe",
    model: "seed",
  });
  setScoreStatus(
    db,
    offer.id,
    "scoring_failed",
    // Ends with its own period, as real errors often do: the note shows exactly one.
    "the model's answer did not match the score format.",
  );
}
// Its only scoring failed: no score to keep, so the page says "Scoring failed" instead.
{
  const c = upsertCompany(db, {
    name: "Faultline Fictional",
    normalizedName: "faultline fictional",
  });
  const offer = insertOffer(db, {
    sourceId: "ashby",
    externalId: "seed-never-scored-failed",
    sourceUrl: "https://jobs.example.invalid/never-scored-failed",
    title: "Never Scored Engineer",
    normalizedTitle: "never scored engineer",
    companyId: c.id,
    companyName: "Faultline Fictional",
    remotePolicy: "remote",
    engagementType: "full-time",
    description: "Never Scored Engineer at Faultline Fictional. TypeScript services.",
  });
  setScoreStatus(db, offer.id, "scoring_failed", "Claude Code timed out");
}

// fresh-offer-alert 1.3: one fictional fresh-offer alert for the notification center.
createNotification(db, {
  kind: "fresh_offer",
  title: "Fresh offer 72: Applied AI Engineer at Contoso Fictional",
  body: "Score 72 · 80 EUR per hour · Posted 20 h ago\nGood fit for evaluation work.",
  dedupeKey: "fresh_offer:seed",
});

db.$client.close();
console.log(`Seeded UI test data in ${dataDir}`);
