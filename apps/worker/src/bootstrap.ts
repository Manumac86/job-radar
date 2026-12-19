import {
  appTimeZone,
  LlmBudget,
  createClaudeCodeClient,
  createResearchClient,
  isEmptyProfile,
  type CompanyProfile,
  type LlmClient,
  type ResearchClient,
} from "@job-radar/core";
import {
  failStaleRuns,
  llmUsageStore,
  resetInterruptedScoring,
  resetInterruptedResearch,
  openOfferIdsForCompany,
  openDatabase,
  runDailyBackupIfDue,
  setTelegramStatus,
  type Db,
} from "@job-radar/db";
import {
  BrowserSessions,
  adapters,
  chooseBrowser,
  defaultProfileDir,
  type ImapAccount,
  type PageReader,
  type ReadOnlyImap,
  createPoliteFetcher,
} from "@job-radar/sources";
import cron from "node-cron";
import { config } from "./config";
import type { WorkerContext } from "./context";
import { Scheduler } from "./ingest/scheduler";
import { importCompaniesFileOnce } from "./ingest/company-file";
import { renormalizeTitles } from "./ingest/pipeline";
import { syncSources } from "./ingest/sources-sync";
import { errorMessage, log } from "./log";
import { DraftService } from "./drafts/service";
import { Notifier } from "./notifier";
import { notifyScoredOffer } from "./notifications/scored";
import { createDigestIfDue } from "./notifications/digest";
import { TelegramService } from "./notifications/telegram";
import { ProfileService } from "./profile-service";
import { ScoringService, recomputeOnWeightChange } from "./scoring/service";
import {
  backFromSnooze,
  sendFollowUpReminders,
  sendOutreachFollowUps,
  sendInterviewReminders,
  suggestNoResponse,
} from "./pipeline/jobs";
import { PrepService } from "./pipeline/prep";
import { LearningService } from "./learning/service";
import { MailService } from "./mail/service";
import { PortalService } from "./portal/service";
import { ResearchService } from "./research/service";
import { ensureManualSource } from "./ingest/import";
import { readSecretFile } from "./secrets";

export interface Worker extends Required<
  Pick<
    WorkerContext,
    | "notifier"
    | "scheduler"
    | "scoring"
    | "drafts"
    | "prep"
    | "learning"
    | "research"
    | "llm"
    | "mail"
    | "portal"
  >
> {
  db: Db;
  profile: ProfileService;
  telegram: TelegramService | null;
  browser: BrowserSessions;
  dataDir: string;
  boardFetch?: typeof fetch;
  start(): void;
  stop(): void;
}

/** Builds every worker service. `start()` begins schedules; tests can skip it. */
export function createWorker(
  options: {
    db?: Db;
    llmClient?: LlmClient;
    researchClient?: ResearchClient;
    newPageReader?: () => PageReader;
    mailConnect?: (account: ImapAccount) => ReadOnlyImap;
    boardFetch?: typeof fetch;
  } = {},
): Worker {
  const db = options.db ?? openDatabase();
  const profile = new ProfileService(db, config.profileDir, config.seedDir);
  profile.reload();
  const notifier = new Notifier(db);
  const telegramToken = readSecretFile(config.secretsDir, "telegram_bot_token");
  const telegramChat = readSecretFile(config.secretsDir, "telegram_chat_id");
  const telegram =
    telegramToken && telegramChat
      ? new TelegramService({
          token: telegramToken,
          ownerChatId: telegramChat,
          db,
          profile,
          webBaseUrl: config.webBaseUrl,
        })
      : null;
  notifier.onCreated((n) =>
    telegram ? telegram.deliver(n) : setTelegramStatus(db, [n.id], "skipped"),
  );

  const oauthToken = readSecretFile(config.secretsDir, "claude_oauth_token") ?? undefined;
  const client =
    options.llmClient ??
    createClaudeCodeClient({ oauthToken, executable: config.claudeExecutable });
  const caps = () => {
    const c = profile.get()?.preferences.scoring.daily_caps;
    return { scoring: c?.scoring ?? 300, drafts: c?.drafts ?? 30, research: c?.research ?? 10 };
  };
  const budget = new LlmBudget(llmUsageStore(db), caps, (e) => {
    notifier.notify({
      kind: "llm_cap_reached",
      title: `Daily ${e.group === "drafts" ? "draft" : e.group} cap reached`,
      body:
        e.group === "research"
          ? `${e.cap} company researches used today. Triggered research waits until midnight (${appTimeZone()}).`
          : `${e.cap} ${e.group === "drafts" ? "drafts" : "scoring calls"} used today. Remaining offers wait as "awaiting score" until midnight (${appTimeZone()}).`,
      dedupeKey: `llm_cap_reached:${e.group}:${e.day}`,
    });
  });
  const scoring = new ScoringService({ db, profile, client, budget, notifier });
  recomputeOnWeightChange(profile, scoring);
  const drafts = new DraftService({ db, profile, client, budget });

  const learning = new LearningService({ db, profile, client, budget, notifier });
  const research = new ResearchService({
    db,
    profile,
    research:
      options.researchClient ??
      createResearchClient({ oauthToken, executable: config.claudeExecutable }),
    client,
    budget,
    ...(options.newPageReader ? { newReader: options.newPageReader } : {}),
  });
  const prep = new PrepService({
    db,
    profile,
    client,
    budget,
    notifier,
    research,
    suggestStories: (offerId) => drafts.suggestStoriesFor(offerId, { onlyIfMissing: true }),
  });
  const mail = new MailService({
    db,
    profile,
    notifier,
    llm: { client, budget },
    secretsDir: config.secretsDir,
    onInterviewStage: (id) => void prep.autoPrepare(id),
    ...(options.mailConnect ? { connect: options.mailConnect } : {}),
  });
  telegram?.setMail(mail);
  const portal = new PortalService({
    db,
    notifier,
    onInterviewStage: (id) => void prep.autoPrepare(id),
  });
  telegram?.setPortal(portal);
  // The old single-mailbox job-alert setup becomes settings on an email account (once).
  try {
    mail.migrateAlertMailbox();
  } catch (err) {
    log.warn("job-alert mailbox migration failed", { error: errorMessage(err) });
  }
  // After research, the company's open offers are rescored with the profile (design D6).
  // A profile without any sourced fact changes nothing, so it does not spend scoring calls.
  research.onFinished((row) => {
    const p = row.profile as unknown as CompanyProfile | null;
    if (p && !isEmptyProfile(p)) scoring.enqueue(openOfferIdsForCompany(db, row.companyId));
  });
  scoring.onScored((offer, score) => {
    // Strong match, or a possible match posted in the last 48 hours (fresh-offer-alert D1).
    notifyScoredOffer(db, notifier, offer, score);
    if (score.scoreClass !== "strong") return;
    if (offer.companyId && profile.get()?.preferences.research.auto_strong) {
      try {
        research.request(offer.companyId, { offerId: offer.id, reason: "strong" });
      } catch (err) {
        log.warn("research request failed", { offerId: offer.id, error: errorMessage(err) });
      }
    }
    void drafts.autoDraft(offer.id);
  });
  const browser = new BrowserSessions({
    profileDir: defaultProfileDir(config.dataDir),
    viewer: process.env["JOB_RADAR_LOGIN_VIEWER"] === "novnc" ? "novnc" : "window",
    // Google Chrome on macOS when installed (Google sign-in works there); Chromium otherwise.
    browser: chooseBrowser(process.env["JOB_RADAR_BROWSER"]),
    log: (msg, data) => log.info(msg, data),
  });
  const scheduler = new Scheduler({
    db,
    profile,
    notifier,
    dataDir: config.dataDir,
    secretsDir: config.secretsDir,
    adapters,
    llm: { client, budget },
    browser,
    mail: mail.alertConnector(),
    portal,
    onNewOffers: (ids) => scoring.enqueue(ids),
    // Test mode: source runs fetch through the same fake as "Check board", never the network
    // (gate 5 finding on A-0059).
    ...(options.boardFetch
      ? {
          fetcherFactory: (onLog: (l: string) => void) =>
            createPoliteFetcher({ onLog, minIntervalMs: 0, fetchImpl: options.boardFetch }),
        }
      : {}),
  });

  const tasks: { stop: () => void }[] = [];
  return {
    db,
    profile,
    notifier,
    scheduler,
    scoring,
    drafts,
    prep,
    learning,
    research,
    mail,
    portal,
    llm: { client, budget },
    telegram,
    browser,
    dataDir: config.dataDir,
    ...(options.boardFetch ? { boardFetch: options.boardFetch } : {}),
    start() {
      const closed = failStaleRuns(db);
      if (closed) log.warn("closed runs interrupted by a restart", { count: closed });
      const requeued = resetInterruptedScoring(db);
      if (requeued) log.warn("re-queued offers interrupted while scoring", { count: requeued });
      const retitled = renormalizeTitles(db);
      if (retitled !== null) log.info("offer titles normalized again", { changed: retitled });
      // The old companies file joins the company list once (ats-target-companies D2).
      try {
        importCompaniesFileOnce(db, config.dataDir);
      } catch (err) {
        log.error("companies file not imported", { error: errorMessage(err) });
      }
      syncSources(db, adapters, profile.get()?.preferences ?? null);
      ensureManualSource(db);
      scheduler.start();
      telegram?.start();
      if (!telegram) log.info("telegram not configured; notifications stay in the app");
      scoring.sweep();
      const researchRequeued = resetInterruptedResearch(db);
      if (researchRequeued) log.warn("re-queued interrupted research", { count: researchRequeued });
      research.sweep();
      backFromSnooze(db);
      tasks.push(
        cron.schedule("*/10 * * * *", () => research.sweep(), { name: "research-sweep" }),
        cron.schedule("*/10 * * * *", () => scoring.sweep(), { name: "scoring-sweep" }),
        cron.schedule(
          "* * * * *",
          () => {
            createDigestIfDue({ db, profile, notifier, webBaseUrl: config.webBaseUrl }, new Date());
            void telegram?.tick();
            mail.tick();
          },
          { name: "notifications" },
        ),
        cron.schedule("*/5 * * * *", () => void sendInterviewReminders(db, notifier), {
          name: "interview-reminders",
        }),
        cron.schedule("7 * * * *", () => void suggestNoResponse(db, notifier), {
          name: "no-response",
        }),
        cron.schedule(
          "37 * * * *",
          () => {
            const prefs = profile.get()?.preferences.notifications;
            sendFollowUpReminders(db, notifier, prefs?.follow_up_days ?? []);
            sendOutreachFollowUps(db, notifier, prefs?.outreach_follow_up_days ?? null);
          },
          { name: "follow-up-reminders" },
        ),
        cron.schedule("3 0 * * *", () => backFromSnooze(db), {
          name: "back-from-snooze",
          timezone: appTimeZone(),
        }),
        cron.schedule("20 4 * * *", () => void learning.daily(), {
          name: "learning-daily",
          timezone: appTimeZone(),
        }),
        cron.schedule(
          "17 * * * *",
          () => {
            runDailyBackupIfDue(db)
              .then((file) => file && log.info("daily backup written", { file }))
              .catch((err: unknown) => log.error("backup failed", { error: errorMessage(err) }));
          },
          { name: "daily-backup" },
        ),
      );
      void runDailyBackupIfDue(db).catch(() => {});
    },
    stop() {
      scheduler.stop();
      void telegram?.stop();
      for (const t of tasks) void t.stop();
    },
  };
}
