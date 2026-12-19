## ADDED Requirements

### Requirement: Weekly targets
The preferences SHALL hold weekly targets for new target companies, applications, recruiter contacts, decision-maker contacts, peer connections, follow-ups, posts and comments, each a whole number from 0 to 100. Defaults SHALL be 15, 10, 10, 10, 5, 10, 2 and 15. The owner SHALL be able to edit them in Settings.

#### Scenario: Defaults
- **WHEN** the preferences have no weekly targets
- **THEN** the weekly plan uses 15, 10, 10, 10, 5, 10, 2 and 15

#### Scenario: Target edited
- **WHEN** the owner sets applications to 6 in Settings and saves
- **THEN** the weekly plan shows a target of 6 applications
