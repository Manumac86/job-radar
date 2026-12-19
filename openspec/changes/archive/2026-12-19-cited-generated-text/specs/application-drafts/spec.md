## ADDED Requirements

### Requirement: Claims cite the CV
Each draft SHALL list the claims its message and screening answers make about the owner, each with the CV or profile line behind it, at most 8. The system SHALL check each line against the master CV and the profile after case and whitespace folding. A claim whose line is not found SHALL be added to "verify before sending". Screening answers SHALL be at most three sentences unless the owner's regenerate instruction asks for more.

#### Scenario: Claim backed by the CV
- **WHEN** the message says the owner led a team of five and lists that claim with the CV line "Lead a team of 5 engineers"
- **THEN** the draft shows the claim with that line and does not list it under "verify before sending"

#### Scenario: Claim the CV does not back
- **WHEN** a claim's line is not in the CV or the profile
- **THEN** it is listed under "verify before sending" as "Not found in your CV: …"

#### Scenario: Short screening answers
- **WHEN** an offer asks three screening questions
- **THEN** each answer is at most three sentences
