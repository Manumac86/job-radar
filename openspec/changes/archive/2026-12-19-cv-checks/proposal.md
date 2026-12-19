# Proposal

Ledger item: A-0054.

## Why

A recruiter reads a CV for results, and an interviewer checks it against what the candidate says. An interview story can contradict the CV without the candidate noticing: the title or dates of a role, the database used, or a language level. Job Radar keeps the master CV, the CV variants and the interview story bank side by side, but nothing compares them, and nothing points out bullets that say what was done without what it achieved.

## What Changes

- **"Check" on each CV.** In Settings, the master CV and each variant get a "Check" button. The owner runs it when they choose; nothing runs on every save. It makes one model call within the daily budget.
- **Bullets with no measurable result.**
  - Job Radar lists every bullet in the experience entries that has no number, percentage, amount or count word. Examples of count words: "half", "doubled", "twice".
  - This detection is plain text matching, with no model.
  - For each flagged bullet, the model suggests one question to ask the owner. Example: "How many merchants used the dashboard each month?"
  - A suggestion that contains a number is discarded: Job Radar never proposes a figure.
- **Contradictions.** The model compares the CV being checked with the master CV and with the stories' "CV line", situation and result. It flags differences in:
  - job titles;
  - dates;
  - stack, for example Milvus in the story and a different vector database in the CV;
  - language level.

  Each contradiction quotes both texts word for word. A quote that is not found verbatim in its document is dropped, as with cited generated text.
- **The owner's words stay the owner's.** The check never edits the CV, a variant or a story. It only lists findings.
- **Saved until something changes.** The last result of each check is kept. When the CV, the master CV or the story bank changes afterwards, the result is marked "Out of date: check again".
- With no story bank, the contradiction check compares the variant with the master CV only. The master CV checked on its own compares with the stories only.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-profile`: new requirements "CV results check", "CV consistency check" and "CV check results kept".

## Impact

- `packages/core`:
  - the bullet finder and count-word list;
  - the check prompt and its schema;
  - quote verification, reusing the existing quote matching.
- `packages/db`: a `cv_checks` table (document id, hash of the inputs, result, date).
- `apps/worker`: a check endpoint that the web app calls.
- `apps/web`: the button and the results in the CV card in Settings.
- One model call per check, counted in the daily budget, with tools disabled.
- Out of scope:
  - rewriting bullets;
  - checking cover letters or drafts;
  - checking LinkedIn (A-0055 proposes a LinkedIn audit).
