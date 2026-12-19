import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  appTimeZone,
  budgetDay,
  nextMidnight,
  type LlmBudget,
  type LlmClient,
} from "@job-radar/core";
import {
  failStaleRuns,
  findOfferBySourceExternalId,
  finishRun,
  getSource,
  startRun,
  updateSource,
  type Db,
  type Run,
  boardsToPoll,
  recordBoardRead,
} from "@job-radar/db";
import {
  SessionExpiredError,
  createPoliteFetcher,
  enrichDoverOffers,
  needsDoverCompany,
  type BrowserAccess,
  type MailConnector,
  type PoliteFetcher,
  type SourceAdapter,
  type MyGreenhouseApplication,
  MYGREENHOUSE_SOURCE_ID,
  SIMPLEAPPLY_SOURCE_ID,
} from "@job-radar/sources";
import { errorMessage, log, redact } from "../log";
import type { Notifier } from "../notifier";
import type { ProfileService } from "../profile-service";
import { ingestMyGreenhouse } from "./mygreenhouse-import";
import { ingestOffers } from "./pipeline";
import type { PortalService } from "../portal/service";
import { ingestSimpleApply, matchesFromOffers } from "./simpleapply-import";
import { readSecretFile } from "../secrets";

export const MAX_CONSECUTIVE_FAILURES = 5;
const STOP_TIME_ZONE = appTimeZone();

export interface RunnerDeps {
  db: Db;
  profile: ProfileService;
  notifier: Notifier;
  dataDir: string;
  secretsDir?: string;
  /** Isolated browser profile for logged-in sources. */
  browser?: BrowserAccess;
  /** The owner's email accounts, for the job-alert source (job-alert-mailboxes). */
  mail?: MailConnector | undefined;
  /** Candidate-portal application statuses (mygreenhouse-source). */
  portal?: Pick<PortalService, "sync"> | undefined;
  adapters: Record<string, SourceAdapter>;
  fetcherFactory?: (onLog: (l: string) => void) => PoliteFetcher;
  llm?: { client: LlmClient; budget?: LlmBudget } | undefined;
  /** Called with ids of new, unfiltered offers (they go to the scoring queue). */
  onNewOffers?: (offerIds: number[]) => void;
  now?: () => Date;
}

export type RunOutcome =
  | { status: "finished"; run: Run }
  | { status: "already_running" }
  | { status: "disabled" }
  | { status: "not_found" };

/** Executes one source run end to end and records it in the run log. */
export async function executeRun(
  deps: RunnerDeps,
  sourceId: string,
  trigger: "schedule" | "manual",
): Promise<RunOutcome> {
  const now = deps.now ?? (() => new Date());
  const source = getSource(deps.db, sourceId);
  if (!source) return { status: "not_found" };
  // Logged-in sources never run unless the owner enabled them after the risk notice.
  if (source.requiresLogin && !source.enabled) return { status: "disabled" };
  const started = startRun(deps.db, sourceId, trigger, now());
  if (!started) return { status: "already_running" };

  const lines: string[] = [];
  // Partial failures (one account of several): the run succeeds and shows them as its error.
  const partialErrors: string[] = [];
  let portalApplications: MyGreenhouseApplication[] | null = null;
  const addLine = (l: string) => {
    if (lines.length < 300) lines.push(redact(l));
  };
  try {
    const adapter = deps.adapters[source.type];
    if (!adapter) throw new Error(`No adapter for source type "${source.type}"`);
    const profile = deps.profile.get();
    if (!profile)
      throw new Error("Profile is missing or invalid; fix it in Settings before running sources");
    const fetcher = deps.fetcherFactory
      ? deps.fetcherFactory(addLine)
      : createPoliteFetcher({ onLog: addLine, minIntervalMs: 1000 });
    const ysettings = profile.preferences.sources[source.type] ?? {};
    let raw = await adapter.fetchOffers({
      sourceId,
      settings: { ...ysettings, ...source.settings },
      preferences: profile.preferences,
      fetch: fetcher,
      log: addLine,
      dataDir: deps.dataDir,
      // The company list drives ATS polling and records each board read (ats-target-companies).
      // While a companies.yaml is still there (not imported, e.g. invalid), the adapters read it
      // and report its errors in the run log, as before.
      atsBoards: existsSync(join(deps.dataDir, "profile", "companies.yaml"))
        ? undefined
        : {
            list: (ats) => boardsToPoll(deps.db, ats),
            report: (board, result) => {
              if (board.id) recordBoardRead(deps.db, board.id, result);
            },
          },
      browser: deps.browser,
      mail: deps.mail,
      reportError: (message) => {
        partialErrors.push(redact(message));
        addLine(`error: ${redact(message)}`);
      },
      reportApplications: (apps) => {
        portalApplications = apps;
      },
      readSecret: (name) => (deps.secretsDir ? readSecretFile(deps.secretsDir, name) : null),
      now,
      llm: deps.llm
        ? { ...deps.llm, model: profile.preferences.scoring.models.scoring }
        : undefined,
    });
    // Dover-hosted SimpleApply matches: the real company from Dover (simpleapply-dover-fixes D1),
    // only for offers not stored yet or stored without a real company.
    if (sourceId === SIMPLEAPPLY_SOURCE_ID)
      raw = await enrichDoverOffers(
        raw,
        fetcher,
        (o) => {
          if (!needsDoverCompany(o.companyName)) return false;
          const stored = findOfferBySourceExternalId(deps.db, sourceId, o.externalId);
          return !stored || needsDoverCompany(stored.companyName);
        },
        addLine,
      );
    // SimpleApply matches may already be applied there: those get an application (design D4).
    const counts =
      sourceId === SIMPLEAPPLY_SOURCE_ID
        ? ingestSimpleApply(deps.db, profile.preferences, matchesFromOffers(raw), now(), addLine)
        : sourceId === MYGREENHOUSE_SOURCE_ID
          ? ingestMyGreenhouse(deps.db, profile.preferences, raw, now(), addLine)
          : ingestOffers(deps.db, sourceId, raw, profile.preferences, now(), addLine);
    // Application statuses go through the email policy, after their jobs were stored (D4).
    if (portalApplications && deps.portal) deps.portal.sync(sourceId, portalApplications, addLine);
    addLine(
      `found ${counts.found}, new ${counts.newCount}, filtered ${counts.filtered}, duplicates ${counts.duplicates}, already known ${counts.updated}${counts.invalid ? `, invalid ${counts.invalid}` : ""}`,
    );
    const run = finishRun(deps.db, started.id, {
      status: counts.invalid > 0 && counts.invalid === counts.found ? "failed" : "ok",
      found: counts.found,
      newCount: counts.newCount,
      filtered: counts.filtered,
      duplicates: counts.duplicates,
      ...(partialErrors.length ? { error: partialErrors.join("; ") } : {}),
      log: lines,
      at: now(),
    });
    updateSource(deps.db, sourceId, { consecutiveFailures: 0, status: "ok", stoppedUntil: null });
    if (counts.newOfferIds.length) deps.onNewOffers?.(counts.newOfferIds);
    log.info("source run finished", { sourceId, ...counts, newOfferIds: undefined });
    return { status: "finished", run };
  } catch (err) {
    const message = errorMessage(err);
    addLine(`error: ${message}`);
    if (err instanceof SessionExpiredError) {
      // A login wall is not a source failure: stop runs until the owner logs in again.
      const run = finishRun(deps.db, started.id, {
        status: "failed",
        error: message,
        log: lines,
        at: now(),
      });
      updateSource(deps.db, sourceId, { status: "session_expired" });
      deps.notifier.notify({
        kind: "session_expired",
        title: `${source.name}: session expired`,
        body: "The site showed its login page. Log in again from Settings → Sessions; runs are paused until then.",
        dedupeKey: `session_expired:${sourceId}:${budgetDay(now())}`,
      });
      return { status: "finished", run };
    }
    const run = finishRun(deps.db, started.id, {
      status: "failed",
      error: message,
      log: lines,
      at: now(),
    });
    const failures = source.consecutiveFailures + 1;
    if (failures >= MAX_CONSECUTIVE_FAILURES) {
      const until = nextMidnight(now(), STOP_TIME_ZONE);
      updateSource(deps.db, sourceId, {
        consecutiveFailures: failures,
        status: "stopped",
        stoppedUntil: until,
      });
      deps.notifier.notify({
        kind: "source_stopped",
        title: `${source.name} stopped for today`,
        body: `${source.name} failed ${failures} times in a row and is paused until tomorrow. Last error: ${message}`,
        dedupeKey: `source_stopped:${sourceId}:${budgetDay(now())}`,
      });
    } else {
      updateSource(deps.db, sourceId, { consecutiveFailures: failures, status: "failing" });
    }
    log.warn("source run failed", { sourceId, error: message, failures });
    return { status: "finished", run };
  }
}

export { failStaleRuns };
