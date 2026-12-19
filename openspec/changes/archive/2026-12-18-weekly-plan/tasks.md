## 1. Targets and storage

- [x] 1.1 Add `weekly_plan` to the preferences schema, with the defaults, and to the Settings form (D3). Verified by schema tests and a Playwright test that edits a target.
- [x] 1.2 Write a migration that adds `weekly_manual_counts`, with queries to read and adjust them, never below zero. Verified by query tests.

## 2. Counting

- [x] 2.1 Add the week boundaries in local time (D1). Verified by unit tests across a Sunday-to-Monday change and a daylight-saving change.
- [x] 2.2 Add the weekly-plan query (D2, D6): current week and the six previous ones. Verified by query tests on fictional companies, applications and contact-log entries, including the distinct-person rule and missing sources.
- [x] 2.3 Add the watch rule (D4). Verified by unit tests at, below and above the threshold, with and without outreach.

## 3. Screens

- [x] 3.1 Add the "This week" panel with target vs done, the manual counters, the watch item and the six-week history. It goes on the current dashboard until A-0057 places it. Verified by a Playwright test on fictional data.

## 4. Docs and gate

- [x] 4.1 Update the user docs on the weekly plan and what each row counts. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
