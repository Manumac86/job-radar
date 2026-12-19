import { ashbyAdapter, greenhouseAdapter, leverAdapter, workableAdapter } from "./adapters/ats";
import { remoteOkAdapter, weWorkRemotelyAdapter } from "./adapters/feeds";
import { darwinAdapter } from "./adapters/darwin";
import { emailAlertsAdapter } from "./adapters/email";
import { hnHiringAdapter } from "./adapters/hn";
import { ycombinatorAdapter } from "./adapters/ycombinator";
import { loggedInAdapters } from "./adapters/logged-in";
import { myGreenhouseAdapter } from "./adapters/mygreenhouse";
import { simpleApplyAdapter } from "./adapters/simpleapply";
import type { SourceAdapter } from "./types";

/** Adapters by source type. Logged-in adapters register themselves in browser-sessions. */
export const adapters: Record<string, SourceAdapter> = {
  greenhouse: greenhouseAdapter,
  lever: leverAdapter,
  ashby: ashbyAdapter,
  workable: workableAdapter,
  hn_hiring: hnHiringAdapter,
  remoteok: remoteOkAdapter,
  weworkremotely: weWorkRemotelyAdapter,
  darwin: darwinAdapter,
  email_alerts: emailAlertsAdapter,
  ycombinator: ycombinatorAdapter,
  ...Object.fromEntries(loggedInAdapters.map((a) => [a.type, a])),
  simpleapply: simpleApplyAdapter,
  mygreenhouse: myGreenhouseAdapter,
};

export function registerAdapter(adapter: SourceAdapter): void {
  adapters[adapter.type] = adapter;
}
