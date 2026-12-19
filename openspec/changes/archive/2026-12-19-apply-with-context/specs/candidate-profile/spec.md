## ADDED Requirements

### Requirement: Apply review level
The preferences SHALL hold the score below which "Mark as applied" shows the recruiter view, from 0 to 100, with a default of 65, editable in Settings → Scoring.

#### Scenario: Level changed
- **WHEN** the owner sets the level to 55 and marks as applied an offer scoring 60
- **THEN** the dialog does not ask why, unless the offer is not eligible
