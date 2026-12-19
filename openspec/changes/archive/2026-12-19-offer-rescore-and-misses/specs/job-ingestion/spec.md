## ADDED Requirements

### Requirement: Import says whether the offer is being scored
After "Add from link", the message SHALL say the offer is being scored only when it was queued for scoring. An offer Job Radar already has and has already scored SHALL keep its score, and the message SHALL say "Already in Job Radar" without claiming it is being scored; the owner can rescore it from its page.

#### Scenario: Already scored offer imported again
- **WHEN** the owner pastes a link to an offer Job Radar already scored
- **THEN** the offer opens with "Already in Job Radar", and no scoring is queued

#### Scenario: Known offer never scored
- **WHEN** the owner pastes a link to a filtered offer that was never scored
- **THEN** it is brought back, queued for scoring, and the message says "Already in Job Radar; scoring it now"

#### Scenario: Scoring paused while importing
- **WHEN** the owner adds a new offer from a link while scoring is paused
- **THEN** the message says "Offer added; it will be scored when scoring resumes", not "scoring it now"
