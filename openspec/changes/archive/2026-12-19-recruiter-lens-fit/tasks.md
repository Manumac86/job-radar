## 1. Score schema, prompt and weights

- [x] 1.1 Add `transferable_fit`, `domain_fit` and `critical_requirements` (at most 8) to the model schema, plus the prompt block of design D7. Verified by schema tests (a 9th item is rejected, a missing field is rejected) and a prompt snapshot test.
- [x] 1.2 Add `scoring.weights` to the profile schema, with Job Radar's defaults, each 0–100, and at least one above 0. Verified by schema tests for absent weights and all-zero weights.
- [x] 1.3 Implement CV-evidence checking and coverage (design D1 and D2). Verified by unit tests: four must-haves with one missing gives 75; a fabricated evidence quote is stored as partial; no must-haves gives the skills sub-score.
- [x] 1.4 Compute the weighted base overall in `applyRules` before the cap, penalty and bonus, keep `model_overall`, and add a "Missing: <requirement>" flag per missing item. Verified by unit tests for the job-scoring delta scenarios: default weights, and the cap still winning.
- [x] 1.5 Update `FakeLlmClient` and test mode with fictional critical requirements. Verified by worker tests staying green.

## 2. Storage and recompute

- [x] 2.1 Write a migration that adds the columns of design D3; set `SCORING_VERSION = 3`; make `recordScore` store them. Verified by migration and query tests.
- [x] 2.2 Add the recompute job on a weight change: no LLM call, a new history row with model "recompute". Verified by a worker test with the LLM budget spy at 0 calls, and a history test.
- [x] 2.3 Add Settings → Scoring weights to the form and the YAML view, with validation. Verified by a Playwright test that changes a weight and sees an offer's score change.

## 3. Screens and reports

- [x] 3.1 On the offer detail, add "What a recruiter will miss", the critical-requirements checklist and the new sub-scores, with "Not checked yet" for older scores. Verified by Playwright tests with fictional offers: gaps combined without repeats, nothing missing, an older score.
- [x] 3.2 Add the calibration report query and panel in "What gets responses": per market, previous against current, with the small-sample note. Verified by query tests on a fictional database with scores at two versions, and a Playwright test.
- [x] 3.3 Add the "Critical requirements" dimension in `responsePatterns`. Verified by query tests.

## 4. Docs and gate

- [x] 4.1 Update the user docs on scoring: sub-scores, weights, recompute and the calibration report. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
