## MODIFIED Requirements

### Requirement: Hard eligibility rules
The system SHALL cap the overall score at 30 when the offer requires residency or the right to work in a place where the owner has none, unless the offer offers visa sponsorship or relocation support and the owner is open to relocation with sponsorship, or when the offer states a rate below the owner's minimum. It SHALL list the reason as a red flag, and the score SHALL record which rule capped it.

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

### Requirement: Preferred regions
The system SHALL add the owner's preferred-region bonus (default 5 points, at most 20) to the overall score of an offer located in, or open to, one of the owner's preferred regions, remote or hybrid, after the model scores it and up to 100. Only an offer whose eligibility is "eligible" or "sponsorship available" SHALL get the bonus. The score SHALL record the bonus and the region that earned it, and the offer SHALL show both.

#### Scenario: Remote role open to Spain
- **WHEN** the preferred regions are [Spain] with a bonus of 5 and the model scores an eligible remote offer open to "Spain, Portugal" at 74
- **THEN** its overall score is 79 and the offer shows "+5 preferred region (Spain)"

#### Scenario: Capped offer in Spain
- **WHEN** an offer in Spain requires a work authorization the owner does not have
- **THEN** its score stays capped at 30 with no bonus

#### Scenario: Remote role elsewhere
- **WHEN** the same profile receives a remote US offer
- **THEN** it gets no bonus and is scored as before

#### Scenario: Preferred region the owner cannot work in
- **WHEN** London is a preferred region, the owner has no UK right to work, and a hybrid London offer states neither sponsorship nor relocation
- **THEN** it gets no bonus

#### Scenario: Preferred region with relocation support
- **WHEN** the same London offer says the company supports relocation and the owner is open to relocation with sponsorship
- **THEN** it gets the London bonus and its eligibility is "sponsorship available"

## ADDED Requirements

### Requirement: Eligibility signals
Scoring SHALL extract from each offer:
- where it requires residency or the right to work;
- whether visa sponsorship is offered, refused or not stated;
- whether relocation support is offered;
- the regions or time zones it is restricted to;
- whether it is office-first;
- the countries the job is in;
- up to three quotes from the offer as evidence, each at most 160 characters.

#### Scenario: Regional restriction extracted
- **WHEN** an offer says "Remote within Europe, CET ±2 hours"
- **THEN** its signals list the restriction to Europe and the CET overlap, with that sentence as evidence

#### Scenario: Evidence is only quoted
- **WHEN** the model returns evidence that does not appear in the offer text
- **THEN** that evidence is dropped, and the signals are kept

### Requirement: Eligibility status
Each scored offer SHALL have one eligibility status, decided by fixed rules from the signals and the profile:
- "not eligible" when the hard eligibility cap applies;
- "likely not eligible" when the likely-ineligible penalty applies;
- "sponsorship available" when the owner lacks the right to work where the job is but sponsorship or relocation lifts it;
- "eligible" otherwise.

#### Scenario: Remote role open to the EU
- **WHEN** the owner has the EU/EEA right to work and a remote offer says "Remote, EMEA"
- **THEN** its eligibility is "eligible"

#### Scenario: Status kept with the score
- **WHEN** an offer is rescored
- **THEN** the new score row records the new status and the previous row keeps its own

### Requirement: Likely-ineligible penalty
An offer located only in countries where the owner has no right to work, stating no openness to a region where the owner has it and no sponsorship or relocation that the owner is open to, SHALL lose the configured penalty (default 20 points, 0 to 50) and get the red flag "Likely <place> only". The penalty SHALL NOT apply to a capped offer. The owner SHALL edit the penalty in Settings → Scoring.

#### Scenario: Remote role located in the US
- **WHEN** a remote offer is located in "San Francisco, CA" with no other region and nothing about sponsorship, and the model scores it 78
- **THEN** its overall score is 58, its eligibility is "likely not eligible", and it has the red flag "Likely US/Canada only"

#### Scenario: Remote role open worldwide
- **WHEN** a remote offer located in New York says "we hire anywhere"
- **THEN** no penalty applies and its eligibility is "eligible"

#### Scenario: Penalty set to zero
- **WHEN** the owner sets the penalty to 0
- **THEN** such an offer keeps its model score but still shows "likely not eligible" and the red flag

### Requirement: Market of an offer
Each scored offer SHALL have a market: the home country (the country of the owner's base location), UK, US/Canada, rest of Europe, worldwide, other or unknown. It SHALL come from the countries the job is in and its regional restrictions, never from a hardcoded country.

#### Scenario: Spanish city
- **WHEN** the owner's base location is in Spain and an offer is located in "Valencia"
- **THEN** its market is the home country, Spain

#### Scenario: Worldwide remote
- **WHEN** a remote offer says it hires anywhere and names no country
- **THEN** its market is "worldwide"

### Requirement: Scoring version
Each score SHALL record the version of the scoring rules and prompt that produced it. A change to the score's fields, prompt or rules SHALL raise the version.

#### Scenario: Older score
- **WHEN** an offer was scored before this change
- **THEN** its score has version 1 and shows no eligibility status

### Requirement: Eligibility backfill
The system SHALL offer a rescore of offers whose latest score has an older version: applied offers first, then open offers by score. It SHALL queue at most 200 at a time so new offers are still scored first, stay within the daily scoring cap, resume the next day, keep the previous scores in history and send no new-offer alerts. A report SHALL count applications by market and eligibility, and how many would be capped.

#### Scenario: Backfill over two days
- **WHEN** 400 offers need a rescore and the daily cap is 300
- **THEN** up to 200 are rescored on the first day, applied offers first, and the rest on the following days

#### Scenario: Report after the backfill
- **WHEN** the owner runs the eligibility report
- **THEN** it prints, for each market, the applications by eligibility status and how many are capped, with their replies

#### Scenario: No alerts
- **WHEN** a backfilled offer now scores above the strong threshold
- **THEN** no new-offer alert is sent for it
