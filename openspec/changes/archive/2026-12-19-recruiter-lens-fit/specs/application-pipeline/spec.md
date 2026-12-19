## ADDED Requirements

### Requirement: Score calibration report
"What gets responses" SHALL show, for each market and for all markets, the applications in each score band (80+, 70–79, 60–69, below 60) with replies, screenings and screening rate, side by side for the current scoring version and the previous one. A screening SHALL be an application that reached a screening call or a later interview stage. Fewer than 15 applications SHALL be noted.

#### Scenario: Comparing old and new scores
- **WHEN** applications have both a previous and a current score
- **THEN** the report shows each band's screening rate under both, per market

#### Scenario: Only old scores
- **WHEN** no application has been rescored yet
- **THEN** the report shows the previous score only and says the backfill has not reached them

### Requirement: Response patterns by critical requirements
"What gets responses" SHALL also group applications by critical-requirement coverage: all met, some partly met, one missing, two or more missing, and unknown for offers scored before this change.

#### Scenario: Comparing coverage
- **WHEN** the owner picks "Critical requirements"
- **THEN** each group shows applications, replies, interviews and response rate, highest rate first
