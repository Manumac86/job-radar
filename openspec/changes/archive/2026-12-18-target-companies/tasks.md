## 1. Storage

- [x] 1.1 Write a migration that adds the target columns to `companies` (D1), plus `company_aliases` and `company_events`. Verified by a migration test that runs on a database from before this change.
- [x] 1.2 Add queries for target companies:
  - list with filters for market and status, and counts per market and per status;
  - get one company, with its offers, people and history;
  - set fields, each hiring-value change writing a history event.

  Verified by query tests on fictional companies.
- [x] 1.3 Make ingest's company upsert look up aliases before creating a company. Verified by an ingest test: an offer under an alias links to the kept company.
- [x] 1.4 Add `mergeCompanies(keep, merge)` as in D5. Verified by a test that checks offers, people, research, aliases, history and the filled fields after a merge.

## 2. Rules

- [x] 2.1 Make `createApplication` move a researching or contacted target to in process, with a history event (D6). Verified by tests for researching, contacted, in process and parked.
- [x] 2.2 Add the paste parser and its duplicate preview (D7) in `packages/core`. Verified by unit tests for tab, comma, dash and URL-only separators, an existing company, an alias, and blank lines.
- [x] 2.3 Check that Switzerland is a right-to-work choice and shows in Settings. Verified by the existing profile test, extended with an assertion.

## 3. Screens

These follow the information architecture approved in A-0057. Until A-0057 is validated, they are built as plain functional pages with the existing components.

- [x] 3.1 Build the companies list, with market tabs, a status filter, the counts and the UK sponsorship warning. Verified by a Playwright test on 60 fictional companies.
- [x] 3.2 Build the company detail and edit form:
  - unset hiring values shown as "to confirm";
  - evidence per value;
  - offers with their score and eligibility;
  - history.

  Verified by a Playwright test.
- [x] 3.3 Build the add form and the paste entry with its preview. Verified by a Playwright test that pastes three lines, one of them a duplicate.
- [x] 3.4 Build the merge flow, with a confirmation that lists what moves. Add the company link on the offer detail. Verified by a Playwright test.

## 4. Docs and gate

- [x] 4.1 Update the README and the user docs on target companies, markets and "to confirm". Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
