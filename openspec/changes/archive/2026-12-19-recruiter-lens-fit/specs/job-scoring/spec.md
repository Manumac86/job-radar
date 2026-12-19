## MODIFIED Requirements

### Requirement: Structured score per offer
The system SHALL score every offer that passes the pre-filter with a structured result: overall score 0–100, sub-scores for skills fit, seniority fit, rate fit, location and time-zone eligibility, engagement fit, transferable skills, domain knowledge and critical-requirement coverage, the critical requirements themselves, a 2–4 sentence rationale, red flags, and which of the owner's offers (service lines) it matches.

#### Scenario: Offer scored
- **WHEN** a new offer passes the pre-filter
- **THEN** it receives a structured score validated against a schema, stored with the model name and timestamp

#### Scenario: Malformed model output
- **WHEN** the model returns output that fails schema validation twice
- **THEN** the offer is marked "scoring failed" with the error and can be retried manually

#### Scenario: Recruiter-lens sub-scores shown
- **WHEN** the owner opens a scored offer
- **THEN** the sub-scores include transferable skills, domain knowledge and critical requirements next to skills and seniority

## ADDED Requirements

### Requirement: Critical requirements
Scoring SHALL list the offer's must-have requirements (at most 8), each marked met, partly met or missing, with evidence from the master CV for met and partly met. Coverage SHALL be 100 × (met + half of partly met) ÷ the number listed; with none listed it SHALL equal the skills sub-score. Each missing requirement SHALL add the red flag "Missing: <requirement>".

#### Scenario: One must-have missing
- **WHEN** an offer lists four must-haves and the master CV shows three, with nothing about the fourth, "Kubernetes in production"
- **THEN** coverage is 75 and the red flags include "Missing: Kubernetes in production"

#### Scenario: Evidence comes from the CV
- **WHEN** a requirement is marked met with evidence that does not appear in the master CV
- **THEN** it is stored as partly met with no evidence

### Requirement: Weighted overall score
The overall score SHALL be the weighted mean of the sub-scores using the owner's weights, before the hard eligibility rules, the likely-ineligible penalty and the preferred-region bonus apply. The model's own overall SHALL be stored as "model overall" for comparison.

#### Scenario: Default weights
- **WHEN** an offer has every sub-score at 80 except critical-requirement coverage at 40, with the default weights
- **THEN** its overall score is the weighted mean, lower than 80, and the model's own overall is stored next to it

#### Scenario: Cap still wins
- **WHEN** the weighted overall is 85 and the offer requires a right to work the owner does not have
- **THEN** the overall is capped at 30

### Requirement: Recompute after a weight change
When the owner saves new weights, the system SHALL recompute the overall score of every offer whose latest score has the recruiter-lens sub-scores, from the stored sub-scores and with no model call, and SHALL add the result to its history.

#### Scenario: Weight raised
- **WHEN** the owner raises the critical-requirements weight and saves
- **THEN** each offer's score changes without any scoring call being spent, and the history shows the previous value
