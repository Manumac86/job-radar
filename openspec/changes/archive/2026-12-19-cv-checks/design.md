# Design

## Context

- The master CV lives at `cv.md`. Variants live as Markdown files under `cvs/`, with a combined hash.
- The interview file holds stories, each with a `cv_line`, a situation and a result.
- Quote matching (`text/quote.ts`) already checks model quotes word for word, ignoring case, accents and spacing.
- Model calls go through the worker's LLM client with tools disabled, and are counted per kind in the daily budget.

## Goals / Non-Goals

**Goals:**
- Findings the owner can verify at a glance: their own bullet, or two quotes side by side.
- No invented numbers, no edits.

**Non-Goals:**
- Automatic checks on save.
- Fixing anything.

## Decisions

### D1. Find bullets without a result with no model

- **What counts as a bullet:** a list item under an experience entry, meaning any `-` or `*` line after a heading or bold role line, until the next section heading.
- **What counts as a result:** a digit, a `%`, a currency sign, or a count word from a short fixed list ("half", "double", "doubled", "twice", "triple", "tripled", "zero", "every").
- This is deterministic, testable and free.
- **Alternative:** let the model judge which bullets lack a result. Rejected: it is unstable between runs and spends budget on the easy part.

### D2. One model call does both jobs

The call receives:
- the flagged bullets;
- the checked CV;
- the master CV, when the checked CV is a variant;
- the stories.

It returns:
- `questions`: one per bullet index;
- `contradictions`: field, the checked-CV quote, the other quote, and the source (`master` or a story id), with a short note.

It runs on the drafting model, kind `drafting`, like the other calls in the drafts cap.
- **Alternative:** two calls. Rejected: double the budget for the same reading.

### D3. Guard the output in code

- A question that contains a digit is replaced by a fixed fallback.
- A contradiction is kept only if both quotes are found word for word in their stated documents, and its field is one of the four.
- **Alternative:** trust the prompt. Rejected: the project already learned from cited generated text that quotes need checking.

### D4. Keep the result with an input hash

`cv_checks` holds one row per document id (`master` or the variant file id), with:
- a hash of the checked text, the master CV and the stories;
- the result as JSON;
- the date.

The page compares the stored hash with the current one to show "Out of date".
- **Alternative:** never store results. Rejected: the owner would pay a call every time they reopen Settings.

### D5. Budget reached

The deterministic list still shows. The questions and the contradictions are skipped with a note.

## Risks / Trade-offs

- [Count words miss a result written in words, such as "dozens of"] → The bullet is listed, and the owner can ignore it. A false positive costs nothing.
- [The model misses a contradiction] → The check is a help, not a guarantee. The page says it compares only titles, dates, stack and language level.
