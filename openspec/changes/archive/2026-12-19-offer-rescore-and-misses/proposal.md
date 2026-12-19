## Why

Gate 5 of the recruiter lens (A-0049) on main found three gaps on the offer page: the decision card said "Nothing obvious" while the Why section listed a CV variant gap; importing a link to an offer already scored said "scoring it now" although nothing was scored; and there was no way to rescore one offer, so an old score without must-haves could only be refreshed by rescoring every open offer. Items A-0071, A-0072 and A-0073.

## What Changes

- The decision card's "What they will miss" uses the same list as the Why section: missing must-haves, partly met ones, then CV variant gaps not already listed, up to three.
- "Add from link" says an offer is being scored only when it was queued for scoring; an offer already scored is opened with "Already in Job Radar".
- The Why block of an offer gets a "Rescore" action that rescores that one offer through the scoring queue, within the daily budget and the scoring pause.

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-dashboard`: the decision card's misses include CV variant gaps.
- `job-scoring`: rescoring one offer from its page.
- `job-ingestion`: importing an offer already known reports whether it is being scored.

## Impact

- `apps/web/src/lib/recruiter-gaps.ts`, `apps/web/src/app/offers/[id]/decision-card.tsx`, `apps/web/src/app/offers/[id]/page.tsx`, a new rescore button component.
- `apps/worker/src/ingest/import.ts` returns whether the offer was queued; `apps/web/src/app/offers/import-actions.ts` words the message from it.
- No new route: the existing `POST /offers/:id/score` does the rescore. Nothing new reaches the network.
