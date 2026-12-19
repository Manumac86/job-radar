## ADDED Requirements

### Requirement: Response patterns by market and eligibility
"What gets responses" SHALL also group applications by market (home country, UK, US/Canada, rest of Europe, worldwide, other, unknown) and by eligibility status, using the latest score of each application's offer. Applications whose offer has no eligibility status SHALL be grouped as "Unknown".

#### Scenario: Comparing markets
- **WHEN** the owner opens "What gets responses" and picks "Market"
- **THEN** each market shows applications, replies, interviews and response rate, highest rate first

#### Scenario: Comparing eligibility
- **WHEN** the owner picks "Eligibility"
- **THEN** "Eligible", "Sponsorship available", "Likely not eligible", "Not eligible" and "Unknown" each show applications, replies, interviews and response rate
