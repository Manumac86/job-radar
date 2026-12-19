# Design

## Context

- `packages/sources/src/companies.ts` loads `data/profile/companies.yaml`, with fields name, `ats` (`greenhouse|lever|ashby`), slug, website, enabled and notes. The file is edited by hand; Settings only says so.
- `packages/sources/src/adapters/ats.ts` reads one company at a time and throws only if every board fails. It uses these endpoints:
  - `boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=true`;
  - `api.lever.co/v0/postings/{slug}?mode=json`;
  - `api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true`.
- `packages/sources/src/http.ts` spaces requests at least 1000 ms apart and backs off on 429 and 5xx, honoring Retry-After. The ATS source runs every 360 minutes by default.
- `target-companies` (A-0058) adds `ats`, `ats_slug` and `careers_url` to `companies`.

## Goals / Non-Goals

**Goals:**
- One list of companies drives both the plan and the polling.
- Adding a board takes a careers URL, not a hand-edited file.
- Workable support, through a documented public endpoint only.

**Non-Goals:**
- Finding a company's ATS by searching the web.
- Any authenticated ATS API.

## Decisions

### D1. Polling is a switch on the company, not on the target status

- `poll_board` is a boolean, true by default when a slug is set.
- Targets and non-targets are both polled. Most entries of today's YAML file are companies the owner watches but has not yet planned around.
- Alternatives considered:
  - Polling only targets. Rejected: it would silently stop polling every imported company until the owner promotes it.
  - Stopping the polling of parked targets automatically. Rejected: parked can mean "not now", and new roles there are still worth seeing. The owner can switch polling off.

### D2. Import the YAML once, then rename it

- At worker start, if `companies.yaml` exists and has not been imported, each entry is upserted by normalized name or alias.
- The upsert sets `ats`, `ats_slug`, website (only if empty), `poll_board` (from `enabled`) and `note` (only if empty).
- The file is then renamed to `companies.imported.yaml` and the import is logged.
- Alternatives considered:
  - Keeping the YAML as a second source of companies. Rejected: two places to edit, and they drift.
  - Writing the database back to YAML. Rejected: no reader needs it, and the database backup already covers it.

### D3. The careers URL is parsed with fixed patterns

- A pure function maps a careers URL to `{ ats, slug }` for the URL forms in the proposal. It makes no network call.
- "Check board" calls the adapter's list function for that one company through the same `http.ts` limits. It returns the count of open roles or the error, and stores neither offers nor run records.
- Alternatives considered:
  - Fetching the careers page and detecting the ATS from its HTML. Rejected: that is closer to scraping, and the URL already carries the answer in the common cases.

### D4. Workable through the documented account endpoint

- The adapter requests `https://www.workable.com/api/accounts/<subdomain>?details=true`. Workable's help center documents it as a public endpoint for job information, and it needs no key.
- Each job maps to a normalized offer like the other ATS adapters.
- Alternatives considered:
  - `apply.workable.com/api/v1/widget/accounts/<subdomain>`. Rejected: it appears only in third-party write-ups, not in Workable's documentation.
  - The SPI v3 API. Rejected: it needs the company's bearer token.
- Checked on live public boards in December 2026 (task 2.1):
  - The documented URL answers with a 302 redirect to `apply.workable.com/api/v1/widget/accounts/<subdomain>?details=true`. The adapter keeps the documented URL and lets fetch follow the redirect, so it lands on whichever URL Workable points to.
  - The response is `{ name, description, jobs }`. Each job has `title`, `shortcode`, `code`, `employment_type`, `telecommuting`, `department`, `url`, `shortlink`, `application_url`, `published_on`, `created_at`, `country`, `city`, `state`, `education`, `experience`, `function`, `industry`, `locations` (`country`, `countryCode`, `city`, `region`, `hidden`) and an HTML `description`. There is no salary field: pay appears only inside the description.
  - Locations marked `hidden` are skipped. An account with no open role returns an empty `jobs`.
  - The fixtures are fictional and follow these fields.

### D5. Board status on the company row

- `board_read_at`, `board_open_roles` and `board_error` are written per company on each run.
- The run record keeps its totals as today.
- Alternatives considered:
  - A per-company run table. Rejected: the company detail needs only the latest state, and the run log already keeps the history.

## Risks / Trade-offs

- **Workable may change or withdraw the endpoint.** Mitigation: a failure there behaves like any failing board. It is reported per company and does not stop the run.
- **More companies mean longer runs.** At one request per second, 100 boards take under two minutes, well inside the 360-minute interval.
