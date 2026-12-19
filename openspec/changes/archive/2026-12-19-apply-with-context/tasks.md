## 1. Storage and preferences

- [x] 1.1 Write a migration that adds `contact_type` and `apply_reason` to `applications`; `createApplication` and the update query accept them; changing the contact writes a timeline note. Verified by migration and query tests.
- [x] 1.2 Add `scoring.apply_review_below` (0–100, default 65) to the profile schema and Settings → Scoring. Verified by a schema test and a Playwright test that edits it.

## 2. Mark as applied

- [x] 2.1 Make the dialog follow design D1: the recruiter view when D2 applies, the CV select always shown when variants exist, the contact radio with no default, and "Confirm applied" enabled only when the answers are complete. Verified by unit tests of the shared rules (`applyReview`, `applyFormProblem`; the web app has no component-test setup) and Playwright for good fit, low score, not eligible, and no pre-selected CV.
- [x] 2.2 Validate the same rules in `markApplied`, and store the contact and reason. Verified by unit tests of `checkApply`, the check the action runs: it rejects a missing contact, reason or CV, a deleted CV, and a stale form whose score now needs the recruiter view; and accepts a complete form.
- [x] 2.3 Add an end-to-end test with fictional offers: mark a low-score offer as applied with "Deliberate bet", then check the application's contact, reason and CV. Verified by Playwright.

## 3. Missing details

- [x] 3.1 Add the "Missing details" mark on pipeline cards, the one-step form in the drawer, and the `?missing=1` filter. Verified by Playwright: a seeded application recorded without a contact (as from mail or the portal) shows the mark, is listed by `?missing=1`, and filling it in removes it.
- [x] 3.2 Add the dashboard count with its link, hidden at zero. Verified by query tests and a Playwright test.

## 4. Response patterns

- [x] 4.1 Add the "Contact" and "Reason for applying" dimensions. Verified by query tests on fictional applications.

## 5. Docs and gate

- [x] 5.1 Update the user docs on the pipeline: the recruiter view, contact, and missing details. Verified by review.
- [x] 5.2 Run `pnpm verify`. Verified when it passes.
