## ADDED Requirements

### Requirement: Sourced reasons
Each reason in a score SHALL name its source, the offer or the CV, and SHALL carry a quote of at most 200 characters from that source. After the model answers and before the score is stored, the system SHALL check each quote against the offer text or the master CV after case and whitespace folding. A reason whose quote is not found SHALL keep its sentence, drop its quote and be stored as having no source. The check SHALL be deterministic and SHALL NOT call the model again.

#### Scenario: Quote found in the CV
- **WHEN** a reason says "You have built ranking in production" with source CV and the quote "Built the ranking and retrieval service"
- **AND** that line appears in the master CV
- **THEN** the reason is stored with its source and quote

#### Scenario: Quote not found
- **WHEN** a reason cites the offer with a quote that does not appear in the offer text
- **THEN** the reason is stored without a quote and is shown as "no source"

#### Scenario: Older scores
- **WHEN** an offer's score is from a scoring version before 4
- **THEN** its rationale is shown as before, with no reasons, until the owner rescores it

## MODIFIED Requirements

### Requirement: Structured score per offer
The system SHALL score every offer that passes the pre-filter with a structured result: overall score 0–100, sub-scores for skills fit, seniority fit, rate fit, location and time-zone eligibility, engagement fit, transferable skills, domain knowledge and critical-requirement coverage, the critical requirements themselves, a one-line summary of at most 160 characters, up to three reasons of at most 140 characters each with their source (see "Sourced reasons"), red flags, and which of the owner's offers (service lines) it matches.

#### Scenario: Offer scored
- **WHEN** a new offer passes the pre-filter
- **THEN** it receives a structured score validated against a schema, stored with the model name and timestamp

#### Scenario: Malformed model output
- **WHEN** the model returns output that fails schema validation twice
- **THEN** the offer is marked "scoring failed" with the error and can be retried manually

#### Scenario: Short by construction
- **WHEN** the model returns four reasons or a reason over 140 characters
- **THEN** the output fails schema validation and is retried as malformed output

#### Scenario: Recruiter-lens sub-scores shown
- **WHEN** the owner opens a scored offer
- **THEN** the sub-scores include transferable skills, domain knowledge and critical requirements next to skills and seniority

### Requirement: Hard eligibility rules
The system SHALL cap the overall score at 30 when the offer requires residency or the right to work in a place where the owner has none, unless the offer offers visa sponsorship or relocation support and the owner is open to relocation with sponsorship, or when the offer states a rate below the owner's minimum. It SHALL list the reason as a red flag, and the score SHALL record which rule capped it. A red flag that comes from the offer SHALL carry the offer's words as its quote, checked as in "Sourced reasons".

#### Scenario: US-only role
- **WHEN** an offer requires US work authorization, states no sponsorship, and the owner has no US right to work
- **THEN** its overall score is at most 30 with the red flag "US right to work required"

#### Scenario: UK role with sponsorship
- **WHEN** an offer requires the right to work in the UK, says "visa sponsorship available", and the owner has no UK right to work but is open to relocation with sponsorship
- **THEN** it is not capped and its eligibility is "sponsorship available"

#### Scenario: Sponsorship offered but the owner is not open to it
- **WHEN** the same offer is scored for an owner who is not open to relocation with sponsorship
- **THEN** it is capped at 30 with the red flag "UK right to work required"

#### Scenario: Requirement the owner meets
- **WHEN** an offer requires the right to work in the EU and the owner has the EU/EEA right to work
- **THEN** no eligibility cap applies

#### Scenario: Red flag with the offer's words
- **WHEN** an offer says "Must be located in the United States"
- **THEN** the red flag carries that quote
