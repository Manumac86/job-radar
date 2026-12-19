# Design

## Context

Generated text on an offer today:

- the score's `rationale`, 20–900 characters, "2-4 sentences", no source (`packages/core/src/scoring/schema.ts`);
- red flags, free strings up to 160 characters;
- the draft's message and screening answers (up to 1,500 characters each), grounded only for figures (`drafts/grounding.ts`);
- company research, already sourced by URL and grounded (`research/ground.ts`).

Two checks already exist and work: the eligibility quote must appear in the offer text (`scoring/eligibility.ts`, `quotedEvidence`), and must-have evidence must appear in the master CV (`scoring/recruiter.ts`, `checkCvEvidence`). Both fold case, quotes and whitespace and never call the model again. This change reuses that pattern for the rest of the generated text.

## Goals / Non-Goals

**Goals:** every generated sentence about fit or about the owner says where it comes from; the text is short at the source, not only cut on screen; no extra model call.

**Non-Goals:** screen layout (A-0057); company research (already sourced); interview prep text; any change to which model or tools are used.

## Decisions

### D1. Reasons replace the rationale

The model returns `summary` (≤160 characters) and `reasons`: at most 3 items of `{ text ≤140, source: "offer" | "cv", quote ≤200 }`. `summary` is stored in the existing `rationale` column, so every reader of `rationale` keeps working and shows one line. `reasons` goes to a new nullable JSON column.

**Alternative considered:** keep the free rationale and ask for citations inline ("…[CV]"). Rejected: inline markers cannot be checked reliably and still produce long text.

### D2. Check quotes, downgrade instead of fail

`checkReasonQuotes(reasons, offerText, cv)` keeps a quote only if it appears in its source after folding, otherwise it sets `quote: null`. The reason stays, marked "no source". Failing the whole score for a bad quote would waste a call and lose the numbers; this is the same choice the must-have evidence made (recruiter-lens-fit D2). The fold helper moves to one shared module used by all three checks.

### D3. Red flags cite the offer when they come from it

`red_flags` becomes `{ text ≤160, quote ≤200 | null }[]`. Rule-made red flags (rate below minimum, eligibility) take the quote the rule already has. Old stored red flags (strings) are read as `{ text, quote: null }`.

### D4. Drafts list claims with their CV line

The draft schema gains `claims: { claim ≤160, cv_line ≤200 }[]` (at most 8). `groundDraft` checks each `cv_line` against the master CV and the profile text; a miss adds "Not found in your CV: <claim>" to `verify_before_sending`. The figure check stays. Screening answers get `max(600)` characters and the prompt asks for at most three sentences; the regenerate instruction can ask for longer, in which case the 1,500 limit applies.

**Alternative considered:** cite each sentence of the cover message. Rejected: a cover message is prose the owner edits; listing its claims beside it is checkable and keeps the message readable.

### D5. Scoring version 4, no forced backlog rescore

`SCORING_VERSION` goes to 4. Older scores show their rationale as before. The owner rescores an offer from its page when wanted. Rescoring the whole backlog would spend the daily budget on offers already decided.

## Risks / Trade-offs

- **The model paraphrases instead of quoting** → many reasons end up "no source". Mitigation: the prompt asks for words copied exactly; the unit fixtures measure the share of found quotes on the UI seed, and if it is under 70 % on real offers the owner sees it in the first week and the prompt is tuned.
- **Shorter text loses nuance** → the summary plus three reasons still carries more checkable content than four unsourced sentences, and the original offer text is one click away.

## Migration Plan

Drizzle migration adds `scores.reasons` and `drafts.claims` (nullable JSON). Red flags keep their column; the reader accepts both shapes. Rollback: revert; the columns are harmless.

## Open Questions

None blocking. The owner may later want reasons from the company profile too (source "research", with its URL); left out to keep the three sources checkable the same way.
