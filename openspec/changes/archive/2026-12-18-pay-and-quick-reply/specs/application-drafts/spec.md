## ADDED Requirements

### Requirement: Recruiter quick reply
From an offer or with no offer, the owner SHALL be able to tick the questions asked (location, pay, hours, start date, phone, call slots, LinkedIn, CV), choose employee or contract and English or Spanish, and get a short reply filled from the profile with no model call. Missing facts SHALL show as "[TO FILL: …]". The reply SHALL be copied by the owner, never sent.

#### Scenario: Three questions answered
- **WHEN** the owner ticks location, pay and start date for an offer, as employee, in English
- **THEN** the reply answers those three from the profile and nothing else

#### Scenario: Missing phone
- **WHEN** the owner ticks phone and the profile has no phone
- **THEN** the reply says "[TO FILL: phone]" and the copy button still works

#### Scenario: CV answer
- **WHEN** the owner ticks CV for an offer whose recommended variant is "Tech Lead"
- **THEN** the reply mentions the CV and the panel shows "Attach: Tech Lead"

### Requirement: Quick reply pay scenario
The quick reply SHALL give pay only as the range of one scenario: the freelance day rate for a contract, and otherwise UK, Switzerland or remote from home according to the offer's market and location. The owner SHALL be able to switch the scenario, and a scenario with no range SHALL show "[TO FILL: pay range]".

#### Scenario: UK employee role
- **WHEN** the offer's market is UK and the owner chooses employee
- **THEN** the reply gives the UK range in its currency

#### Scenario: Contract
- **WHEN** the owner chooses contract for any offer
- **THEN** the reply gives the freelance day-rate range

#### Scenario: Never a single figure
- **WHEN** any quick reply includes pay
- **THEN** it states a minimum and a maximum
