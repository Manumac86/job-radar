## ADDED Requirements

### Requirement: Pay ranges per scenario
The preferences SHALL hold optional pay ranges for four scenarios: remote from the home country, UK and Switzerland (yearly gross), and freelance (day rate), each with a minimum, a maximum and a currency. The minimum SHALL be lower than the maximum. The owner SHALL be able to edit them in Settings.

#### Scenario: Single figure refused
- **WHEN** the owner saves the UK range with minimum 90000 and maximum 90000
- **THEN** Settings refuses it with "Give a range: the minimum must be lower than the maximum"

#### Scenario: Day rate below the scoring minimum
- **WHEN** the freelance range starts at 350 and the minimum day rate for scoring is 400
- **THEN** Settings saves it and warns that the range starts below the scoring minimum

### Requirement: Reply facts
The preferences SHALL hold optional reply facts: a location line, working hours and time-zone overlap, start availability, phone, preferred call slots and LinkedIn URL, editable in Settings. They SHALL stay in the local profile and SHALL never be logged.

#### Scenario: Facts saved
- **WHEN** the owner saves start availability "two weeks' notice"
- **THEN** quick replies use "two weeks' notice" for the start date
