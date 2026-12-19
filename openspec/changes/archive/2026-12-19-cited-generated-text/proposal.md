# Proposal

## Why

The owner finds that offers carry too much generated text, and cannot tell which sentence comes from the offer, which from the CV and which the model made up. The coaching addendum (kept outside the repository) asks that every generated line cite the offer or the CV. Today the score's rationale is 2–4 free sentences with no source, and a draft's claims are checked only for numbers. The redesign (A-0057) caps generated text on screen; this change makes the text short and sourced at the point where it is generated. Ledger item A-0065, opened on the owner's decision of 17 December 2026.

## What Changes

- **The score's rationale becomes up to three reasons.** Each reason is one sentence of at most 140 characters, with its source (the offer or the CV) and a short quote from that source. A one-line summary of at most 160 characters replaces the 2–4 sentence rationale and is the line the folded block shows.
- **Quotes are checked, not trusted.** After scoring, Job Radar checks each quote against the offer text or the master CV, after case and whitespace folding, the same check the eligibility quote and the must-have evidence already use. A reason whose quote is not found keeps its sentence, loses the quote and is marked "no source".
- **Red flags cite the offer** when they come from it (for example "US residency required" with the offer's words).
- **Drafts list their claims about the owner with the CV line behind each.** A claim whose CV line is not found goes to "verify before sending", as ungrounded figures already do. Screening answers default to at most three sentences.
- **Scoring version 4.** Scores before it keep their rationale and are shown as before; the owner's existing "rescore" action brings an offer to version 4. No automatic rescoring of the backlog.
- **No model or tool change.** The calls stay on `packages/core/llm` with tools disabled. More output fields, slightly shorter output overall.

Out of scope: how the text is laid out on screen (A-0057, design D3), company research (already sourced by URL, company-research spec), interview prep text (its own change, `interview-story-bank`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-scoring`: "Structured score per offer" replaces the rationale with sourced reasons and a summary line; "Hard eligibility rules" adds the offer quote on red flags; a new requirement "Sourced reasons" defines the quote check.
- `application-drafts`: a new requirement "Claims cite the CV" lists each claim about the owner with its CV line, and screening answers are capped at three sentences.

## Impact

- `packages/core/src/scoring` (schema, prompt, a new `reasons.ts` check, version 4), `packages/core/src/drafts` (schema, prompt, grounding).
- `packages/db`: a nullable `reasons` JSON column on scores and a nullable `claims` JSON column on drafts (Drizzle migration). The `rationale` column keeps the summary line.
- `apps/worker`: scoring and draft jobs store the new fields; the MCP `get_offer` tool returns the reasons.
- `apps/web`: the offer detail shows reasons with their source; until A-0057 lands, as a list under the current rationale block.
- Tests: core unit tests for the quote check; fixtures and seeds gain reasons; UI tests read reasons.
- Depends on nothing pending. Recommended before A-0057's decision-card group (4).
