## MODIFIED Requirements

### Requirement: Response patterns
The dashboard SHALL show, across all applications, the response rate and the number reaching an interview grouped by source, engagement type, score band, time from posting to applying, whether a Job Radar draft was sent, and CV sent, noting when there are fewer than 15 applications. The time from posting to applying SHALL be measured from the offer's posted date when the source gave one, and from its first-seen date otherwise; the grouping SHALL say how many applications used the first-seen date.

#### Scenario: Comparing sources
- **WHEN** the owner opens "What gets responses" and picks "Source"
- **THEN** each source shows applications, replies, interviews and response rate, highest rate first

#### Scenario: Comparing CV variants
- **WHEN** the owner opens "What gets responses" and picks "CV sent"
- **THEN** each variant, the master CV and "Unknown" show applications, replies, interviews and response rate, highest rate first

#### Scenario: Posted date unknown for some applications
- **WHEN** 12 of 40 applications are for offers with no posted date and the owner picks "Time from posting to applying"
- **THEN** those 12 are grouped by the time from first seen to applied, and the view says "12 of 40 by first-seen date (posting date unknown)"
