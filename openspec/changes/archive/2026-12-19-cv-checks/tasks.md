# Tasks

## 1. Core

- [x] 1.1 Add the bullet finder and the result detector (D1). Verified by unit tests on the fictional seed CV: bullets with digits, a percentage, "half" and "twice" are not flagged; "Owned the merchant dashboard…" is flagged; headings and the skills section are ignored.
- [x] 1.2 Add the check prompt, its schema and the output guards (D2, D3). Verified by unit tests with a fake model: a question with a number becomes the fallback; a contradiction with a quote not found verbatim, or with an unknown field, is dropped; a contradiction with valid quotes is kept with its source.

## 2. Storage and worker

- [x] 2.1 Write a migration that adds `cv_checks`, with save, read and input-hash queries (D4). Verified by query tests.
- [x] 2.2 Add the worker endpoint that runs a check within the daily budget and degrades when the budget is reached (D5). Verified by worker tests: a normal run, budget reached, and no story bank.

## 3. Settings

- [x] 3.1 Add "Check" to the master CV and to each variant, with the results ("No measurable result" with the questions, and "Contradictions" with both quotes and their source), the date, and the "Out of date: check again" mark. Verified by a Playwright test on the fictional profile in test mode.

## 4. Docs and gate

- [x] 4.1 Update the user docs on CV variants. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
