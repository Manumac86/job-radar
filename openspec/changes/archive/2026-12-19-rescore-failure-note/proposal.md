## Why

Gate 5 of "Rescore one offer" (A-0073) found that when a rescore fails on an offer that already has a score, the offer page shows the old score as if nothing happened: the worker marks the offer `scoring_failed` with its error, but the page only shows that error when there is no score at all. The owner cannot tell that the score shown is out of date, or why. Item A-0075.

## What Changes

- When the latest scoring of an offer that already has a score failed, the Why block and the decision card's "How a recruiter sees it" say "The last rescore failed: <error>. This is the score from <date>.", next to the score the offer keeps.
- Rescore stays available to try again; once a score lands, the note goes.
- An offer that never had a score keeps its current "Scoring failed: <error>" text.

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-dashboard`: the offer page says when the last rescore of a scored offer failed.

## Impact

- `apps/web/src/app/offers/[id]/rescore-failed.tsx` (new), `page.tsx` and `decision-card.tsx`.
- UI test seed: one fictional offer with a score whose latest scoring failed.
- No change to the worker or the database: the status and error already exist.
