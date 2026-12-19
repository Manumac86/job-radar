// Fills a throwaway data dir with fictitious offers, applications and notifications, to try the UI
// or take screenshots without real data:
//   JOB_RADAR_DATA_DIR=/tmp/job-radar-demo pnpm --filter @job-radar/web demo:seed
// Every company and person here is invented.
import {
  addNote,
  addPersonToOffer,
  createApplication,
  linkPersonToOffer,
  createDraft,
  createNotification,
  finishRun,
  insertOffer,
  moveStage,
  openDatabase,
  recordScore,
  setTriage,
  startRun,
  upsertCompany,
  upsertSource,
  addContact,
  addTargetCompany,
  adjustManualCount,
  createConversation,
  createPerson,
  setPersonKind,
  updateCompany,
} from "@job-radar/db";
import { appTimeZone, dayIn } from "@job-radar/core/time";
import { weekOf } from "@job-radar/core/weekly";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const dataDir = process.env["JOB_RADAR_DATA_DIR"];
if (!dataDir || !dataDir.includes("job-radar-demo"))
  throw new Error("Set JOB_RADAR_DATA_DIR to a folder whose name contains job-radar-demo");
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(join(dataDir, "profile"), { recursive: true });
const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");
for (const f of ["cv.md", "preferences.yaml", "companies.yaml", "interview.yaml"])
  cpSync(join(seedDir, f), join(dataDir, "profile", f));

const db = openDatabase();
const day = 86_400_000;
const ago = (days: number, hours = 0) => new Date(Date.now() - days * day - hours * 3_600_000);

const sources = [
  ["ashby", "ashby", "Ashby job boards"],
  ["greenhouse", "greenhouse", "Greenhouse job boards"],
  ["lever", "lever", "Lever job boards"],
  ["ycombinator", "ycombinator", "Y Combinator"],
  ["hn_hiring", "hn_hiring", "Hacker News: Who is hiring"],
  ["remoteok", "remoteok", "RemoteOK"],
  ["weworkremotely", "weworkremotely", "We Work Remotely"],
  ["email_alerts", "email_alerts", "Job-alert emails"],
] as const;
for (const [id, type, name] of sources) {
  upsertSource(db, { id, type, name, enabled: true });
  const run = startRun(db, id, "schedule", ago(0, 2));
  if (run)
    finishRun(db, run.id, {
      status: "ok",
      found: 20 + id.length * 3,
      newCount: 3 + (id.length % 5),
      filtered: 8 + (id.length % 7),
      duplicates: 2,
      at: ago(0, 2),
    });
}

type Cls = "strong" | "possible" | "weak";
interface Demo {
  title: string;
  company: string;
  source: string;
  score: number;
  engagement: "contract" | "full-time" | "part-time";
  comp: [number, number, string, "hour" | "day" | "year"] | null;
  days: number;
  why: string;
  flags?: string[];
  triage?: "shortlisted" | "dismissed";
  stage?: string;
}

const demo: Demo[] = [
  {
    title: "Senior AI Engineer (LLM apps)",
    company: "Northwind Health",
    source: "ashby",
    score: 92,
    engagement: "full-time",
    comp: [140_000, 170_000, "USD", "year"],
    days: 0,
    why: "Production RAG and evaluation work matches the CV closely; remote across EMEA.",
    triage: "shortlisted",
  },
  {
    title: "Founding Full-Stack Engineer",
    company: "Relecloud",
    source: "ycombinator",
    score: 88,
    engagement: "full-time",
    comp: [130_000, 160_000, "USD", "year"],
    days: 1,
    why: "Next.js and Node stack, seed stage, team of 6: inside the target.",
    stage: "technical_interview",
  },
  {
    title: "Contract LLM Engineer",
    company: "Trey Research",
    source: "hn_hiring",
    score: 86,
    engagement: "contract",
    comp: [85, 100, "EUR", "hour"],
    days: 1,
    why: "Six-month contract building an agent over internal docs; rate above target.",
    stage: "screening_call",
  },
  {
    title: "Staff Frontend Engineer, Design Systems",
    company: "Contoso",
    source: "greenhouse",
    score: 84,
    engagement: "full-time",
    comp: [120_000, 150_000, "EUR", "year"],
    days: 2,
    why: "Design-system ownership and React depth; staff level is a stretch but evidenced.",
    stage: "applied",
  },
  {
    title: "AI Product Engineer",
    company: "Proseware",
    source: "lever",
    score: 81,
    engagement: "full-time",
    comp: null,
    days: 2,
    why: "Ships LLM features end to end; salary not stated.",
    flags: ["Rate unknown"],
    triage: "shortlisted",
  },
  {
    title: "Senior Full-Stack Engineer (TypeScript)",
    company: "Fabrikam Labs",
    source: "weworkremotely",
    score: 78,
    engagement: "full-time",
    comp: [90_000, 110_000, "EUR", "year"],
    days: 3,
    why: "Good stack fit; product is B2B analytics.",
    stage: "final_interview",
  },
  {
    title: "Tech Lead, Search & Retrieval",
    company: "Woodgrove",
    source: "ashby",
    score: 76,
    engagement: "full-time",
    comp: [150_000, 180_000, "USD", "year"],
    days: 3,
    why: "Retrieval experience fits; asks for 4 h overlap with US Pacific.",
    flags: ["Overlap with US Pacific"],
  },
  {
    title: "Freelance Next.js Developer",
    company: "Wingtip Toys",
    source: "email_alerts",
    score: 72,
    engagement: "contract",
    comp: [60, 70, "EUR", "hour"],
    days: 4,
    why: "Short e-commerce rebuild; rate at the minimum.",
    stage: "offer_received",
  },
  {
    title: "Frontend Engineer, Data Visualization",
    company: "Lucerne Publishing",
    source: "remoteok",
    score: 68,
    engagement: "full-time",
    comp: [70_000, 85_000, "EUR", "year"],
    days: 4,
    why: "Strong React fit, below target salary.",
  },
  {
    title: "Backend Engineer (Node.js)",
    company: "Adatum",
    source: "greenhouse",
    score: 64,
    engagement: "full-time",
    comp: [80_000, 95_000, "EUR", "year"],
    days: 5,
    why: "Backend-only role; less product ownership than wanted.",
    stage: "rejected",
  },
  {
    title: "Machine Learning Engineer",
    company: "Tailspin Analytics",
    source: "lever",
    score: 61,
    engagement: "full-time",
    comp: [110_000, 130_000, "USD", "year"],
    days: 5,
    why: "Mostly model training in Python; LLM integration is a small part.",
  },
  {
    title: "Developer Advocate, AI",
    company: "Fourth Coffee",
    source: "ycombinator",
    score: 55,
    engagement: "full-time",
    comp: null,
    days: 6,
    why: "Advocacy role with travel; not an engineering target.",
    flags: ["Rate unknown", "Travel 30%"],
  },
  {
    title: "Senior PHP Developer",
    company: "Litware",
    source: "weworkremotely",
    score: 32,
    engagement: "full-time",
    comp: [45_000, 55_000, "EUR", "year"],
    days: 6,
    why: "PHP-only stack and salary below minimum.",
    flags: ["Rate below minimum (≈27 EUR/h < 55 EUR/h)"],
    triage: "dismissed",
  },
  {
    title: "Blockchain Engineer",
    company: "Coho Chain",
    source: "remoteok",
    score: 38,
    engagement: "full-time",
    comp: [100_000, 120_000, "USD", "year"],
    days: 7,
    why: "Web3 protocol work; outside your targets.",
    flags: ["Matches what you avoid: crypto and web3"],
    triage: "dismissed",
  },
  {
    title: "Full-Stack Engineer, Payments",
    company: "Wide World Importers",
    source: "ashby",
    score: 74,
    engagement: "full-time",
    comp: [95_000, 115_000, "EUR", "year"],
    days: 8,
    why: "Payments dashboards, React and PostgreSQL: close to Contoso experience.",
  },
  {
    title: "AI Engineer, Agents",
    company: "VanArsdel",
    source: "hn_hiring",
    score: 83,
    engagement: "contract",
    comp: [90, 110, "USD", "hour"],
    days: 9,
    why: "Agent tooling for support teams; remote contract.",
    stage: "applied",
  },
  {
    title: "Senior React Native Engineer",
    company: "Margie's Travel",
    source: "greenhouse",
    score: 47,
    engagement: "full-time",
    comp: [70_000, 80_000, "EUR", "year"],
    days: 10,
    why: "Mobile-first; little web or AI work.",
  },
  {
    title: "Product Engineer, Copilot",
    company: "Alpine Ski House",
    source: "lever",
    score: 79,
    engagement: "full-time",
    comp: [105_000, 125_000, "EUR", "year"],
    days: 12,
    why: "Copilot features in a SaaS product; good fit.",
    stage: "no_response",
  },
];

// A fictional agency recruiter, on offers of two companies (people-directory).
let recruiter: { id: number; company: string; linkedAgain: boolean } | null = null;
const cls = (s: number): Cls => (s >= 80 ? "strong" : s >= 60 ? "possible" : "weak");
demo.forEach((d, i) => {
  const c = upsertCompany(db, { name: d.company, normalizedName: d.company.toLowerCase() });
  const offer = insertOffer(db, {
    sourceId: d.source,
    externalId: `demo-${i}`,
    sourceUrl: `https://jobs.example.invalid/demo/${i}`,
    title: d.title,
    normalizedTitle: d.title.toLowerCase(),
    companyId: c.id,
    companyName: d.company,
    remotePolicy: "remote",
    engagementType: d.engagement,
    compMin: d.comp ? d.comp[0] * 100 : null,
    compMax: d.comp ? d.comp[1] * 100 : null,
    compCurrency: d.comp ? d.comp[2] : null,
    compPeriod: d.comp ? d.comp[3] : null,
    rateUnknown: !d.comp,
    description: `${d.title} at ${d.company}. Remote. TypeScript, React and LLM features.`,
    postedAt: ago(d.days, 3),
    firstSeenAt: ago(d.days, 2),
  });
  recordScore(db, {
    offerId: offer.id,
    overall: d.score,
    modelOverall: d.score,
    skillsFit: Math.min(100, d.score + 4),
    seniorityFit: Math.min(100, d.score + 2),
    rateFit: d.comp ? Math.min(100, d.score) : 50,
    locationFit: 90,
    engagementFit: 85,
    scoreClass: cls(d.score),
    rationale: d.why,
    // Fictional sourced reasons (cited-generated-text D1): words from the offer and the CV.
    reasons: [
      {
        text: "The offer asks for TypeScript and LLM features.",
        source: "offer",
        quote: "TypeScript, React and LLM features",
      },
      {
        text: "Your CV shows RAG and LLM integration work.",
        source: "cv",
        quote: "RAG, LLM integration, evaluations",
      },
    ],
    redFlags: d.flags ?? [],
    serviceLines: d.score >= 75 ? ["llm-features"] : ["full-stack-product"],
    model: "demo",
  });
  if (d.triage) setTriage(db, offer.id, d.triage, d.triage === "dismissed" ? "Not a fit" : null);
  if (d.score >= 80 && !d.stage) {
    createDraft(db, {
      offerId: offer.id,
      message: `Hi ${d.company} team, I build LLM features in production: at Northwind Analytics I shipped a retrieval-augmented assistant used by 3,000 analysts a week. I would love to bring that to your team.`,
      screeningAnswers: [],
      suggestedRate: d.comp
        ? { amount: 80, currency: "EUR", period: "hour", reasoning: "Within your target." }
        : null,
      verifyBeforeSending: ["Placeholder to fill: [portfolio link]"],
      claims: [
        { claim: "Builds LLM features in production", cv_line: "LLM integration, evaluations" },
      ],
      model: "demo",
    });
  }
  if (d.stage) {
    const app = createApplication(db, { offerId: offer.id, at: ago(d.days + 6) });
    // A fictional recruiter and a note on the first application (offer-notes-and-people).
    if (!demo.slice(0, i).some((x) => x.stage)) {
      const alex = addPersonToOffer(db, offer.id, {
        name: "Alex Example",
        role: "Recruiter",
        company: "Northwind Talent",
        linkedinUrl: "https://www.linkedin.com/in/alex-example",
        email: null,
        phone: null,
        other: null,
        note: null,
      });
      addNote(db, offer.id, "Alex suggested mentioning the RAG evaluation work.");
      recruiter = { id: alex.id, company: d.company, linkedAgain: false };
    }
    const path: Record<string, string[]> = {
      applied: [],
      screening_call: ["screening_call"],
      technical_interview: ["screening_call", "technical_interview"],
      final_interview: ["screening_call", "technical_interview", "final_interview"],
      offer_received: ["screening_call", "technical_interview", "offer_received"],
      rejected: ["screening_call", "rejected"],
      no_response: ["no_response"],
    };
    (path[d.stage] ?? []).forEach((stage, k) =>
      moveStage(db, app.id, stage, { at: ago(d.days + 4 - k) }),
    );
  }
  if (
    recruiter &&
    !recruiter.linkedAgain &&
    !d.stage &&
    d.company !== recruiter.company &&
    d.score >= 75
  ) {
    linkPersonToOffer(db, offer.id, recruiter.id);
    recruiter.linkedAgain = true;
  }
  if (d.score >= 85)
    createNotification(db, {
      kind: "strong_match",
      title: `Strong match (${d.score}): ${d.title} at ${d.company}`,
      body: d.why,
      offerId: offer.id,
      dedupeKey: `demo-strong-${i}`,
      telegramStatus: "sent",
    });
});

// Background volume for the ingestion chart: offers dropped by the keyword pre-filter.
const filteredTitles = ["Junior Developer", "Sales Engineer", "PHP Developer", "On-site QA Lead"];
for (let i = 0; i < 90; i++) {
  const [id] = sources[i % sources.length]!;
  const daysAgo = (i * 5) % 21;
  const title = filteredTitles[i % filteredTitles.length]!;
  const offer = insertOffer(db, {
    sourceId: id,
    externalId: `demo-filtered-${i}`,
    sourceUrl: `https://jobs.example.invalid/filtered/${i}`,
    title,
    normalizedTitle: title.toLowerCase(),
    companyName: "Example Co",
    remotePolicy: "remote",
    rateUnknown: true,
    description: `${title}.`,
    postedAt: ago(daysAgo, 4),
    firstSeenAt: ago(daysAgo, 3),
  });
  setTriage(db, offer.id, "filtered", "Pre-filter: title");
}

// Targeted search (target companies, people, contacts, conversations, the weekly plan): all
// fictional, so Today and Metrics have something to show.
{
  // Days in the app's time zone, like the weekly plan (a UTC day can land in another week).
  const today = (n = 0) => dayIn(new Date(Date.now() - n * day), appTimeZone());
  const targets: [string, "remote_home" | "uk" | "switzerland", 1 | 2 | 3 | 4 | 5][] = [
    ["Woodgrove", "remote_home", 5],
    ["Lucerne Publishing", "switzerland", 4],
    ["Proseware", "uk", 4],
    ["Tailspin Analytics", "remote_home", 3],
    ["Wide World Importers", "uk", 3],
    ["Fabrikam Labs", "remote_home", 4],
  ];
  const ids = targets.map(([name, market, fit]) => {
    const { company } = addTargetCompany(db, { name, normalizedName: name.toLowerCase(), market });
    updateCompany(db, company.id, { fit, fitReason: "Fictional fit reason." });
    return company;
  });
  const person = (
    name: string,
    role: string,
    company: string,
    kind: "decision_maker" | "recruiter" | "peer",
  ) => {
    const p = createPerson(db, {
      name,
      role,
      company,
      linkedinUrl: null,
      email: null,
      phone: null,
      other: null,
      note: null,
    });
    setPersonKind(db, p.id, kind);
    return p;
  };
  const mira = person("Mira Castell", "VP Engineering", "Woodgrove", "decision_maker");
  person("Tomás Ferrer", "CTO", "Lucerne Publishing", "decision_maker");
  const ana = person("Ana Ruiz", "Talent Partner", "Proseware", "recruiter");
  const ben = person("Ben Okafor", "Technical Recruiter", "Wide World Importers", "recruiter");
  person("Iker Sanz", "Staff Engineer", "Woodgrove", "peer");
  // This week: first messages to a recruiter and a decision maker; an older one to a second
  // recruiter (seven days ago) has no reply yet, so its follow-up is due on Today.
  addContact(db, {
    personId: ana.id,
    occurredOn: today(7),
    channel: "linkedin",
    kind: "first_message",
  });
  addContact(db, {
    personId: ben.id,
    occurredOn: today(1),
    channel: "linkedin",
    kind: "first_message",
  });
  addContact(db, {
    personId: mira.id,
    occurredOn: today(0),
    channel: "email",
    kind: "first_message",
  });
  adjustManualCount(db, weekOf(new Date(), appTimeZone()).start, "comments", 4);
  adjustManualCount(db, weekOf(new Date(), appTimeZone()).start, "posts", 1);
  void ids;
  // One recruiter call about an application (conversations-and-reposts).
  const anyApp = db.$client.prepare("select id from applications order by id limit 1").get() as
    { id: number } | undefined;
  if (anyApp)
    createConversation(db, {
      occurredOn: today(2),
      kind: "recruiter_call",
      applicationIds: [anyApp.id],
      note: "Fictional call: scope, team and next steps.",
    });
}

db.$client.close();
console.log(`Seeded demo data in ${dataDir}`);
