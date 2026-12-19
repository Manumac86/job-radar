## ADDED Requirements

### Requirement: Weekly plan
The system SHALL show, for the current week (Monday to Sunday, local time), each weekly target with a target above 0 next to what was done, counted from records: companies that became targets, applications by the day they were sent (their applied date), distinct recruiters, decision makers and peers with a first message logged, follow-ups logged, and the manual post and comment counts.

#### Scenario: Midweek
- **WHEN** this week 4 companies became targets, 3 applications were sent and first messages were logged to 2 recruiters and 1 decision maker
- **THEN** the plan shows 4/15 companies, 3/10 applications, 2/10 recruiters and 1/10 decision makers

#### Scenario: Two messages to one person
- **WHEN** a first message and a follow-up to the same recruiter were logged this week
- **THEN** recruiter contacts counts 1 and follow-ups counts 1

#### Scenario: Hidden target
- **WHEN** the posts target is 0
- **THEN** the plan shows no posts row

### Requirement: Manual weekly counts
The owner SHALL be able to raise or lower the current week's post and comment counts by hand, and the counts SHALL never go below zero.

#### Scenario: Comment added
- **WHEN** the owner adds one comment
- **THEN** this week's comments count rises by one and stays after a reload

### Requirement: Weekly plan watch item
When this week's applications exceed one and a half times their target and the recruiter, decision-maker and peer contact counts are all zero, the plan SHALL show a warning with the application count.

#### Scenario: Volume without outreach
- **WHEN** the applications target is 10, 16 applications were sent this week and no first messages were logged
- **THEN** the plan shows "16 applications, no outreach this week"

#### Scenario: Outreach started
- **WHEN** 16 applications were sent and one first message to a peer was logged
- **THEN** no warning is shown

### Requirement: Weekly plan history
The system SHALL show done against target for each of the six previous weeks, per target, using the targets in force now.

#### Scenario: Six weeks back
- **WHEN** the owner opens the weekly plan history
- **THEN** each target shows six weekly values with the target for comparison
