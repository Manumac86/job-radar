# Design

## Context

- `packages/core/src/scoring/rules.ts` `applyRules` already caps at 30 when the model's `eligibility.restricted_to`, or `statedResidency()` (regular expressions for US, UK and Canada), names a place that `ownerCovers()` does not cover. It adds the flag "<place> residency required".
- `statedResidency()` lifts only the US requirement when the offer mentions sponsorship. Nothing records which rule capped an offer.
- The preferred-region bonus (`regionMatch` on location and regions) is skipped only for capped offers.
- `owner.work_authorization` is a free list of strings, such as "EU". `ownerCovers()` maps a hardcoded list of EU member states to "EU".
- `location.accepted_regions` is passed to the model only. No deterministic rule reads it.
- `scores` keeps one row per scoring, with no version. `offers.score` and `offers.score_class` hold the latest score.
- `ScoringService.rescoreOpen()` rescores open offers without an application, and the scored hook sends new-offer alerts.

## Goals / Non-Goals

**Goals:**
- The model extracts facts; fixed rules decide the status, the cap and the penalty.
- Every decision shows its evidence on screen.
- Old scores stay comparable with new ones.

**Non-Goals:**
- Reading application forms or the company's careers site to check sponsorship.
- Changing the pre-filter: no offer is filtered out before scoring for eligibility, so the owner can still see it with "Show not eligible".
- New sub-scores or weights (A-0049).

## Decisions

### D1. Profile: keep the right-to-work list and add one boolean

- `owner.work_authorization` stays the list of regions where the owner has the right to work. A region not on the list is "no".
- `owner.open_to_sponsorship: boolean` is added, default `false`.
- Settings shows the list as checkboxes for EU/EEA, UK, US, Canada and Switzerland, plus free tags for others.
- Alternative considered: a map of region to yes/no. Rejected, because "no" is already the default for anything not listed, and a map would duplicate the list and need a migration of every profile.
- `canonicalPlace()` learns "EU/EEA", "EEA" and "Switzerland". `ownerCovers()` keeps the EU member-state list, extended to all EU and EEA states, so "Valencia, Spain" resolves through the job's country rather than through a city list (D4).

### D2. Signals come from the model; the rules stay deterministic

- `eligibility` in the model schema grows, staying `.strict()`:
  - `restricted_to` is kept, so v1 rows stay readable;
  - `sponsorship`: offered, refused or not stated;
  - `relocation_support`: boolean;
  - `remote_scope`: worldwide, regions, countries or not stated;
  - `remote_regions`;
  - `office_first`;
  - `job_countries`;
  - `evidence`: up to three quotes.
- `statedResidency()` stays as a backstop for the cap. Its sponsorship check is extended to every place, and it also reads "relocation support".
- An evidence quote is kept only if it appears in the offer text after whitespace and case folding. That stops invented quotes on screen.
- Alternative considered: regular expressions only. Rejected, because location strings such as "San Francisco, CA" or "Remote (EST hours)" need judgment that a list of patterns does not cover. The model's facts are checked by rules, never trusted as the verdict.

### D3. Status and the order of the rules

The rules run in this order:

1. The hard cap: rate, then right to work.
2. Sponsorship lift: when the owner is open to sponsorship and the offer offers sponsorship or relocation, a right-to-work requirement does not cap, and the status is "sponsorship available".
3. The likely-ineligible penalty: all `job_countries` lie outside the owner's right to work, `remote_scope` does not include a region the owner covers, and there is no sponsorship or relocation.
4. The preferred-region bonus, for "eligible" or "sponsorship available" offers only.

- The penalty is `scoring.likely_ineligible_penalty`, default 20, range 0 to 50. With default thresholds (strong 80, possible 60), an offer scored 78 drops to 58, so it is "weak" and sends no alert.
- `FinalScore` gains `eligibility`, `capReason` (rate, right to work or null), `eligibilityPenalty`, `market` and the kept `evidence`.
- "Not eligible" comes from the right-to-work cap only; a rate cap records `capReason = rate` without hiding the offer. The penalty never applies to a capped offer.
- The model's old `owner_eligible` verdict is dropped: the cap comes from `restricted_to` and the stated-requirement patterns.
- Alternative considered: capping "likely not eligible" offers too. Rejected, because the handoff asks for a penalty, and a stated location is weaker evidence than a stated requirement.

### D4. Market

- `marketOf(jobCountries, remoteScope, homeCountry)` returns one of:
  - home, when the job is in the country of `owner.base_location`;
  - UK;
  - US/Canada;
  - rest of Europe (EU, EEA, Switzerland);
  - worldwide (remote scope "worldwide" with no country);
  - other;
  - unknown.
- The home country comes from `owner.base_location`: the last comma part, resolved through a small country-name table.
- An offer scored before this change has no market. "What gets responses" groups it as "Unknown" until the backfill reaches it.
- Alternative considered: a city list. Rejected, because a first manual count with a city list missed Spanish cities, while the model names the country directly.

### D5. Storage

- New columns on `scores`:
  - `scoring_version` (integer, default 1 for existing rows);
  - `eligibility` (enum, null for v1);
  - `eligibility_evidence` (JSON);
  - `eligibility_signals` (JSON);
  - `market`;
  - `cap_reason`;
  - `eligibility_penalty` (the points taken, 0 by default), so the offer can show "−20 likely not eligible" next to the model score.
- New columns on `offers`: `eligibility` and `market`, copied from the latest score like `score` and `score_class`, and indexed for the list filter.
- `SCORING_VERSION = 2` lives in `packages/core/src/scoring`. A-0049 raises it to 3.
- One Drizzle migration, additive only; it rolls back by ignoring the columns.

### D6. Backfill

- `ScoringService.backfill()` marks as "awaiting score":
  - offers with an application whose latest score has a version below `SCORING_VERSION`;
  - then open offers, by score descending.
- It queues at most 200 of them (one sweep's worth), so the daily cap keeps room for new offers. The rest waits as "awaiting score" for the next sweep, which takes never-scored offers first, then offers with an application, then the rest by score. It resumes after a restart, because the state lives in `offers.score_status`.
- Alerts: decided from the database, not an in-memory set. A rescore of an offer whose latest score has an older version sends no alert (and starts no research or draft), so it holds after a restart too. The dashboard's activity still shows it.
- Trigger:
  - a "Rescore for eligibility" button in Settings → Scoring, next to "Rescore open offers";
  - `pnpm --filter worker backfill:eligibility` for the command line.
- Report: `pnpm --filter worker report:eligibility` prints, from the local database, a table of applications by market × eligibility, with capped counts and replies. It writes nothing to the repository. Its output is the owner's data, so it stays on screen or in the owner's own files.
- Alternative considered: a one-off script that scores outside the service. Rejected, because it would bypass the budget, the queue and the pause on login errors.

### D7. UI

- Offer detail: an Eligibility line under the score, made of:
  - a status badge, with its text label and not color alone;
  - the quotes as a short list;
  - the cap reason, when one applies.
- Offers list:
  - an "Eligibility" select in the filter row;
  - a "Show not eligible" switch next to "Show applied", using the same URL parameter pattern and the same way of leaving rows out of the total and the pagination.
- "What gets responses": two new dimensions in `responsePatterns`, "Market" and "Eligibility", read from `offers.market` and `offers.eligibility`.

## Risks / Trade-offs

- [The model misreads a location and penalizes a role open to the EU.] → The evidence is shown. "Show not eligible" brings it back, and the penalty is configurable down to 0.
- [The backfill takes about three days for roughly 700 offers at 300 calls a day.] → Applied offers go first, so the report is ready after day one. Open offers follow.
- [The scoring prompt grows.] → The new fields are short enums and lists. The 12,000-character offer limit is unchanged.
- [Rescoring an applied offer changes `offers.score`, which "What gets responses" reads.] → This is intended: bands use the latest score. A-0049 adds the versioned comparison.

## Migration Plan

1. Run the migration. Existing rows get `scoring_version = 1` and null eligibility.
2. Profiles load unchanged, with `open_to_sponsorship` set to false. The owner turns it on in Settings.
3. The owner runs the backfill, or the item's verification does it with fictional data.
4. Rollback: revert the commits. The extra columns are ignored by the old code.

## Open Questions

- Whether "rest of Europe" should split out Switzerland. Today the owner has no Swiss right to work, so the eligibility status already shows the difference. This can be revisited after a month of data.
