## ADDED Requirements

### Requirement: Rescore one offer
The offer page SHALL offer a "Rescore" action in its Why block, also when the offer has no score or its scoring failed. It SHALL queue that one offer for scoring like any other scoring: within the daily budget, after a pause ends, with the current profile, preferences and CV variants. While queued the offer SHALL read "Awaiting score"; the new score SHALL replace the current one and the previous one SHALL stay in the score history.

#### Scenario: Old score without must-haves
- **WHEN** the owner opens an offer whose score shows "Must-haves not checked yet" and clicks "Rescore"
- **THEN** the offer reads "Awaiting score", and once scored the card shows its must-haves met and the score history has both scores

#### Scenario: Scoring failed
- **WHEN** the owner clicks "Rescore" on an offer whose scoring failed
- **THEN** it is queued again and its error is cleared once a score is stored

#### Scenario: Scoring paused
- **WHEN** scoring is paused (Claude Code not logged in, or the daily cap reached) and the owner clicks "Rescore"
- **THEN** the pause stays, the message says the offer will be scored when scoring resumes, and the offer reads "Awaiting score" until then

#### Scenario: Filtered offer
- **WHEN** the owner opens an offer filtered before any score
- **THEN** it has no "Rescore", because filtered offers are never scored
