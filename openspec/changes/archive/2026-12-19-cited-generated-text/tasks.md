# Tasks

Ledger item A-0065. Owner approval of this proposal first. Every group runs `pnpm verify` before it is ticked and is committed locally on its own.

## 1. Shared quote check

- [x] 1.1 Move the fold helper to `packages/core/src/text/quote.ts` with `quoteIn(quote, source)`, and use it from `eligibility.ts` and `recruiter.ts`. Verify: the existing eligibility and recruiter tests pass unchanged.

## 2. Scoring

- [x] 2.1 Schema: `summary` and `reasons` (≤3, ≤140 characters, source, quote) replace `rationale` in the model schema; red flags become `{ text, quote }`. Raise `SCORING_VERSION` to 4. Verify: schema unit tests reject four reasons and a 141-character reason.
- [x] 2.2 Add `checkReasonQuotes` and the red-flag quote check, run after the model answers. Verify: unit table test with a quote in the offer, a quote in the CV, a paraphrase (downgraded) and an empty quote.
- [x] 2.3 Prompt: ask for words copied exactly, one sentence per reason. Verify: `reasons.test.ts` checks the prompt wording; the test-mode scorer returns reasons whose quotes are checked like real ones.
- [x] 2.4 DB: migration for `scores.reasons`; store `summary` in `rationale`; read old red-flag strings. Verify: db tests for a version 3 row and a version 4 row.

## 3. Drafts

- [x] 3.1 Schema and prompt: `claims` with `cv_line`; screening answers at most three sentences (600 characters) unless the instruction asks for more. Verify: schema unit tests.
- [x] 3.2 Grounding: a missing `cv_line` adds "Not found in your CV: …" to verify before sending. DB migration for `drafts.claims`. Verify: unit tests for a found and a missing line; db test.

## 4. Surfaces

- [x] 4.1 Offer detail: reasons with their source and quote, "no source" when dropped; version 3 scores show the rationale as before. Draft block lists claims with their CV line. Verify: `offer-detail.spec.ts` on the UI seed with both versions.
- [x] 4.2 MCP `get_offer` returns reasons inside the `<untrusted>` block. Verify: `mcp.test.ts`.
- [x] 4.3 Demo and UI seeds gain fictional reasons and claims. Verify: `pnpm verify`.

## 5. Owner check

- [x] 5.1 The owner rescores five real offers and reads them. Verify: the owner confirms in chat that each reason's source is right and the text is short enough.
