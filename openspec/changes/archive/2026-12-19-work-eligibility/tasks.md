## 1. Profile: right to work and sponsorship

- [x] 1.1 Add `owner.open_to_sponsorship` (default false) and `scoring.likely_ineligible_penalty` (default 20, 0–50) to the profile schema and `profile-seed/`, and show the penalty in Settings → Scoring as a number field with its range. Verified by schema tests (an old profile loads with the defaults, and a penalty of 60 is rejected) and a Playwright test that edits the penalty and finds it in the YAML view.
- [x] 1.2 Extend `canonicalPlace()` and `ownerCovers()` to cover EU/EEA, EEA and Switzerland, and every EU and EEA state. Verified by unit tests for "EU/EEA" covering Germany and Norway, and not covering the UK.
- [x] 1.3 In Settings → About you, show "Right to work" as checkboxes for EU/EEA, UK, US, Canada and Switzerland plus free tags, and add the "Open to relocation with visa sponsorship" switch. Verified by a Playwright test that edits both, saves, and finds them in the YAML view, with the file's comments kept.

## 2. Eligibility signals, status, penalty and market

- [x] 2.1 Extend the model schema's `eligibility` with sponsorship, relocation, remote scope and regions, office-first, job countries and evidence; extend the prompt's instructions. Verified by schema tests: v1-shaped output is rejected for v2, and an extra field is rejected.
- [x] 2.2 Add evidence filtering: keep a quote only if it appears in the offer text after whitespace and case folding. Verified by unit tests with one real and one invented quote.
- [x] 2.3 Extend `statedResidency()` so a sponsorship or relocation statement lifts the requirement for every place, not only the US. Verified by unit tests for UK and US texts, with and without sponsorship.
- [x] 2.4 Implement the rule order of design D3 in `applyRules`:
  - cap, then sponsorship lift, then penalty, then bonus;
  - `FinalScore` returns `eligibility`, `capReason` and `market`;
  - the flag "<place> right to work required" replaces "<place> residency required".

  Verified by unit tests for every scenario in the job-scoring delta: US-only, UK with sponsorship, sponsorship without openness, EU requirement met, remote US, worldwide, penalty 0, London with and without relocation.
- [x] 2.5 Implement `marketOf()` with the home country taken from `owner.base_location`. Verified by unit tests: Valencia with a Spanish base gives home, London gives UK, Toronto gives US/Canada, Berlin gives rest of Europe, "anywhere" gives worldwide, and no country gives unknown.
- [x] 2.6 Update `FakeLlmClient` and test mode, so fictional offers return eligibility signals. Verified by existing worker tests staying green and one new test-mode fixture per status.

## 3. Storage and scoring version

- [x] 3.1 Write a migration that adds `scoring_version`, `eligibility`, `eligibility_evidence`, `eligibility_signals`, `market` and `cap_reason` to `scores`, and `eligibility` and `market` (indexed) to `offers`; existing rows get version 1. Verified by a migration test on a copy of a fixture database.
- [x] 3.2 Make `recordScore` store the new fields and copy `eligibility` and `market` to the offer. Add `SCORING_VERSION = 2`. Verified by a db query test.

## 4. Backfill and report

- [x] 4.1 Add `ScoringService.backfill()`: applied offers with an older version first, then open offers by score, within the daily cap and with no new-offer alerts. Verified by worker tests with a cap of 3 and 5 offers (3 the first day, 2 after the reset, no alert sent), and by a restart test.
- [x] 4.2 Add a "Rescore for eligibility" button in Settings → Scoring, and the `backfill:eligibility` command. Verified by a route test and a Playwright test that shows the queued count.
- [x] 4.3 Add the `report:eligibility` command, which prints applications by market × eligibility with capped counts and replies, read-only. Verified by a test on a fictional database that checks the printed table.

## 5. Screens

- [x] 5.1 Add the Eligibility line on the offer detail: a badge with its label, the quotes, the cap reason, and "Eligibility not checked yet" for v1 scores. Verified by Playwright tests for "not eligible" and "sponsorship available" fictional offers, in light and dark mode.
- [x] 5.2 Add the "Eligibility" filter and the "Show not eligible" switch in the offers list; hidden rows are left out of the total and the pagination. Verified by query tests and a Playwright test, including the 390 px layout.
- [x] 5.3 Add the "Market" and "Eligibility" dimensions in `responsePatterns` and "What gets responses". Verified by query tests with fictional applications and a Playwright test that picks each one.

## 6. Docs and gate

- [x] 6.1 Update the user docs on scoring and Settings, covering eligibility, sponsorship, the penalty and the backfill. Verified by review.
- [x] 6.2 Run `pnpm verify`. Verified when it passes.
