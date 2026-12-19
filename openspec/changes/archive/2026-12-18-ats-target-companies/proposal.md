# Proposal

Ledger item: A-0059. It depends on `target-companies` (A-0058).

## Why

Job Radar already polls the public job boards of Greenhouse, Lever and Ashby. It does so for the companies listed in `data/profile/companies.yaml`. That file is edited by hand, sits apart from the target list, and has no place for a company's status, market or people.

Once target companies exist (A-0058), the boards to poll should come from them. Adding a company to the plan, with its careers page, should be enough for Job Radar to watch its open roles. Workable is missing, and the owner asked to check its public options before building.

## What Changes

- **Polling comes from companies.** Any company with an ATS and a board slug is polled, whether or not it is a target. The owner can switch polling off per company. The ATS source stays one source in Settings, with its interval and run log.
- **`companies.yaml` is imported once.**
  - On the first start after this change, each entry becomes a company with its ATS, slug, website and polling switch. Entries are not made targets; the owner promotes them.
  - The file is then renamed to `companies.imported.yaml` and is no longer read.
  - The same applies to the seed profile on first setup.
- **The board is read from the careers URL.** When the owner enters a careers page, Job Radar recognizes the ATS and the slug from these URL forms:
  - `boards.greenhouse.io/<slug>` and `job-boards.greenhouse.io/<slug>`;
  - `jobs.lever.co/<slug>`;
  - `jobs.ashbyhq.com/<slug>`;
  - `apply.workable.com/<slug>` and `<slug>.workable.com`.
  - "Check board" makes one request to the public board and shows how many open roles it lists, or the error.
- **Workable.** Job Radar polls Workable through the public endpoint that Workable documents in its help center: `www.workable.com/api/accounts/<subdomain>?details=true`. It needs no key. The undocumented widget endpoint is not used.
- **Board status per company.** The company detail shows when its board was last read, how many open roles it lists, and the last error. A board that keeps failing is reported without stopping the other companies.
- **Same pipeline.** New offers from these boards go through the existing pre-filter, de-duplication, scoring and eligibility. Once A-0052 adds the fresh-offer notification, they trigger it like any other offer.
- **Polite fetching stays as is:** public GETs only, at least one second between requests, backoff on 429 and 5xx that honors Retry-After, no cookies and no login.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-ingestion`:
  - modified requirement "Configurable sources";
  - new requirements "ATS boards from companies", "Board from a careers URL", "Workable boards", "Board status per company" and "One-time import of the companies file".

## Impact

- `packages/sources`:
  - `companies.ts` loads companies from the database instead of the YAML file;
  - a Workable adapter added to `adapters/ats.ts`;
  - a careers-URL parser.
- `packages/db`:
  - a `poll_board` column and board-status columns (last read, open roles, last error) on `companies`;
  - the import on migration.
- `apps/web`: the ATS fields, "Check board" and the board status on the company detail. Settings' note about `companies.yaml` is replaced.
- Network: only the public board endpoints already used, plus Workable's documented one.
- Out of scope:
  - discovering a company's ATS by searching the web;
  - any ATS that needs a key or a login;
  - the fresh-offer notification itself (A-0052).
