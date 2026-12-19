# Design

## Context

- The model returns `overall` plus five sub-scores: skills, seniority, rate, location and engagement. `applyRules` takes the model's `overall` as the base.
- `scores.model_overall` stores the model's overall before the bonus.
- CV variant gaps (`cv.gaps`) are requirements the master CV supports and the recommended variant does not show. They are stored in `scores.cv_gaps`.
- `responsePatterns` groups applications by the latest `offers.score`. Nothing compares score versions.
- A-0048 adds `scoring_version`, `market` and the backfill. This change builds on them.

## Goals / Non-Goals

**Goals:**
- A score whose parts a recruiter would recognise, with weights the owner can change cheaply.
- A report that shows whether the new score predicts screenings better than the old one.

**Non-Goals:**
- Fitting the weights automatically.
- ATS keyword matching.
- Changing the CV variant recommendation.

## Decisions

### D1. The model extracts; Job Radar weighs

- The model keeps returning `overall`, now stored only as `model_overall`, and the sub-scores.
- It adds:
  - `transferable_fit` and `domain_fit`, each 0 to 100;
  - `critical_requirements`: up to 8 items of `{requirement, status, evidence}`, with status met, partial or missing.
- Coverage is computed by Job Radar, not by the model: 100 × (met + 0.5 × partial) ÷ n, or the skills sub-score when n is 0.
- Base overall = Σ wᵢ × subᵢ ÷ Σ wᵢ, rounded. Then come the A-0048 rules: cap, penalty, bonus.
- Default weights, Job Radar's own: critical requirements 25, skills 20, seniority 15, transferable 10, domain 10, location 10, engagement 5, rate 5.
  - The rate weight stays low because rate is often not stated, and the rate floor is a hard rule.
- Alternatives considered:
  - Letting the model compute the overall from instructions. Rejected: weights in a prompt cannot be calibrated or recomputed without new calls.
  - An extra penalty per missing must-have on top of the coverage weight. Rejected, because it would count the same gap twice. A missing must-have already costs points through coverage and shows as a red flag.

### D2. Evidence check

- A met or partly met item keeps its evidence only if the text appears in the master CV after whitespace and case folding. Otherwise it is stored as partial, with no evidence.
- This mirrors the offer-evidence check in A-0048 and keeps fabricated CV claims off screen.

### D3. Storage

- New columns on `scores`:
  - `transferable_fit` and `domain_fit`, nullable for older rows;
  - `critical_requirements` (JSON);
  - `critical_coverage` (integer);
  - `weights` (JSON): the weights used, so a recompute can be traced.
- `SCORING_VERSION = 3`.
- A recompute inserts a new score row that copies the sub-scores, with `model` set to "recompute" and the same version. History shows it as a recompute.
- Alternative considered: updating rows in place. Rejected, because the spec keeps history for every score change.

### D4. Recompute job

- Saving the preferences with changed `scoring.weights` triggers a worker job.
- The job recomputes every offer whose latest score is version 3 or higher and has the recruiter-lens sub-scores, one row at a time (each `recordScore` is its own transaction). Scores without the sub-scores are left alone.
- The worker learns about new weights from the profile reload that every save already triggers: a listener compares the previous and new `scoring.weights`.
- It calls no LLM, so it is not limited by the daily cap.
- It reuses `applyRules`, with a model-score object rebuilt from the stored row.

### D5. Calibration report

- For each application:
  - the previous score is the latest score row with a version below the current one;
  - the current score is the latest row at the current version.
- Bands are 80+, 70–79, 60–69 and below 60. They are a little finer than the class thresholds, so the middle band where screenings happen is visible.
- Market comes from the A-0048 market, or "unknown".
- The table has columns for applications, replies, screenings and screening rate under "Previous" and "Current", one block per market plus "All".
- A screening means the application reached `screening_call` or any later interview stage, using the existing `INTERVIEW_REACHED` set.
- Alternatives considered:
  - a rank correlation number. Rejected: with a handful of screenings it would be noise presented as precision;
  - plain counts per band. Chosen, with the small-sample note.

### D6. Offer detail

- "What a recruiter will miss" lists:
  - missing items first, then partial ones, each with its status label;
  - then the CV variant gaps not already listed. Two items count as the same when their text matches after case folding, or when one contains the other.
- Below it, a "Critical requirements" checklist shows every item with its status and evidence.
- The sub-score list adds transferable skills, domain knowledge and coverage. The weights in use appear in a tooltip on the overall.

### D7. Prompt

- One instruction block describes critical requirements:
  - must-haves are what the offer states as required, not "nice to have";
  - at most 8, phrased as short noun phrases.
- The block also covers transferable skills and domain knowledge.
- The wording is Job Radar's own. Nothing comes from any third-party tool.

## Risks / Trade-offs

- [The model lists a nice-to-have as a must-have.] → The checklist shows every item, so the owner can see it. The prompt separates required from preferred wording.
- [The weights are a guess until there are outcomes.] → The report exists to judge them. Changing them costs no LLM calls.
- [The bigger output raises the scoring cost per call a little.] → The output stays small (8 short items at most). The daily cap is unchanged.

## Migration Plan

1. Run the additive migration. Older rows have null new columns.
2. Older profiles get the default weights.
3. The A-0048 backfill, run after this change, rescores to version 3.
4. Rollback: revert. The old code ignores the new columns and reads `overall` as before.
