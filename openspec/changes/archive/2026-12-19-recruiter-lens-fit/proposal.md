# Proposal

Ledger item: A-0049.

## Why

The score does not predict what happens after applying. In the owner's own data, the highest score band got the fewest replies, and every screening came from the middle band. The model judges overall fit as a whole. A recruiter reads an offer differently: they check the must-haves first, then seniority and domain, then whether other experience transfers.

Job Radar also cannot tell whether a change to the score makes it better, because nothing compares scores with outcomes.

## What Changes

- **Recruiter-lens sub-scores**: the structured score adds:
  - **critical requirements**: the offer's must-haves, each marked met, partly met or missing, with the evidence from the master CV;
  - **transferable skills**: experience that is not a direct match but carries over;
  - **domain knowledge**: the industry or product domain.

  Seniority fit stays explicit.
- **Job Radar's own weights**: the overall score becomes a weighted mean of the sub-scores, with default weights defined by Job Radar and editable in Settings. The model's own overall is still stored, as "model overall".
- **Missing must-haves**: each missing critical requirement lowers the critical-requirements sub-score and appears as the red flag "Missing: <requirement>".
- **"What a recruiter will miss"**: a section on the offer detail combining missing and partly met critical requirements with the CV variant gaps that already exist.
- **Recompute without the model**: changing a weight recomputes the overall of every score that has the new sub-scores, from the stored sub-scores, with no LLM call.
- **Calibration report**: "What gets responses" shows, per market, the score bands against the screening rate, for the current score and the previous one, so the owner sees whether the new score predicts better.
- **Previous score kept**: the previous score of every offer stays in its history and in the report. Nothing deletes it.
- **New grouping**: "What gets responses" groups applications by critical-requirement coverage.
- The scoring version rises to 3. The eligibility backfill from A-0048 rescores to the latest version, so running it once after both changes covers both.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-scoring`:
  - modified requirement "Structured score per offer";
  - new requirements "Critical requirements", "Weighted overall score" and "Recompute after a weight change".
- `candidate-profile`: new requirement "Score weights".
- `job-dashboard`: new requirement "What a recruiter will miss".
- `application-pipeline`: new requirements "Score calibration report" and "Response patterns by critical requirements".

## Impact

- `packages/core`:
  - scoring schema and prompt (three new sub-score fields, critical requirements);
  - rules (weighted overall);
  - a new `scoring.weights` preference.
- `packages/db`:
  - new columns on `scores`: transferable skills, domain fit, critical requirements and coverage;
  - calibration and coverage queries.
- `apps/worker`: a recompute job after a weight change.
- `apps/web`: offer detail, Settings → Scoring weights, "What gets responses".
- Depends on A-0048 for the scoring version, the market and the backfill. Implement after it.
- Out of scope:
  - automatic fitting of the weights: there are too few outcomes to fit them;
  - ATS keyword coverage of the CV;
  - outreach drafts (A-0054).
