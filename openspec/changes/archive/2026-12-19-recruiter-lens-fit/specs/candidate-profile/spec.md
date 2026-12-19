## ADDED Requirements

### Requirement: Score weights
The preferences SHALL hold one weight per sub-score, from 0 to 100, with Job Radar's defaults when absent. At least one weight SHALL be above 0. The owner SHALL edit them in Settings → Scoring.

#### Scenario: Profile without weights
- **WHEN** a profile written before this change is loaded
- **THEN** it uses the default weights

#### Scenario: All weights zero
- **WHEN** the owner sets every weight to 0 and saves
- **THEN** the form refuses the value and the file is not written
