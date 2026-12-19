# application-drafts Specification

## Purpose
Drafts cover letters and freelance proposals from the owner profile and the offer, grounded in the CV, for the owner to review and send manually.

## Requirements

### Requirement: Tailored draft generation
The system SHALL generate, on request or automatically for strong matches, an application draft for an offer: a cover message or proposal (default ≤ 180 words) that cites the most relevant evidence from the CV, answers to any screening questions found in the offer, a suggested rate or price consistent with the profile, and a short list of claims the owner must verify.

#### Scenario: Draft for strong match
- **WHEN** an offer is classified strong
- **THEN** a draft is created and linked to the offer within the same run

#### Scenario: Regenerate with instruction
- **WHEN** the owner asks to regenerate with an instruction such as "shorter, emphasize RAG"
- **THEN** a new draft version is created and earlier versions remain viewable

### Requirement: No fabrication
Drafts MUST only use facts present in the CV or profile. Any statement the model cannot ground SHALL be listed under "verify before sending" instead of stated as fact.

#### Scenario: Missing metric
- **WHEN** the offer asks for a metric the CV does not contain
- **THEN** the draft leaves a bracketed placeholder and lists it under "verify before sending"

### Requirement: Human-only submission
The system MUST NEVER submit a draft, fill an application form, or send a message on any site or by email. The UI SHALL offer "Copy draft" and "Open offer page" actions, and a "Mark as applied" action that the owner triggers after sending manually.

#### Scenario: Owner sends manually
- **WHEN** the owner copies the draft, sends it on the site, and clicks "Mark as applied"
- **THEN** an application is created in stage "applied" with the sent draft version attached

### Requirement: Company facts in drafts
When a company profile exists, drafts MAY mention its facts (product, recent round, news) and SHALL mention only facts present in the profile. Each company fact used in a draft SHALL be listed under the draft with its source link so the owner can check it before sending.

#### Scenario: Draft cites a recent round
- **WHEN** a draft is generated for a company whose profile records "Series B, October 2026"
- **THEN** the draft may mention the round and the draft panel lists "Series B, October 2026" with its source link

### Requirement: CV variant in drafts
When CV variants exist, a draft SHALL be generated for one variant: the offer's recommended variant by default, or the one the owner picks before generating. The draft SHALL emphasize that variant's evidence, SHALL record which variant it used, and MUST still ground every fact in the master CV or the profile.

#### Scenario: Default variant
- **WHEN** an offer's score recommends "Tech Lead" and a draft is generated
- **THEN** the draft emphasizes the Tech Lead variant's evidence and shows "Written for CV: Tech Lead"

#### Scenario: Owner picks another variant
- **WHEN** the owner picks "AI Engineer" and regenerates
- **THEN** a new draft version is written for AI Engineer and earlier versions keep their variant

#### Scenario: Fact only in the master CV
- **WHEN** the selected variant omits a metric that the master CV contains and the offer asks for it
- **THEN** the draft may state the metric, and nothing absent from both the master CV and the profile is stated as fact

### Requirement: Outreach drafts
The owner SHALL be able to request, for a company, an outreach draft for one audience (decision maker, recruiter, peer, referral request), optionally attached to one of the company's offers. Each draft SHALL have a connection note of at most 300 characters and a message of at most 120 words, grounded in the CV, the profile, the company research profile and the attached offer, under the same no-fabrication rules as application drafts.

#### Scenario: Company with no open role
- **WHEN** the owner requests a decision-maker draft for Contoso, which has no offers
- **THEN** a draft with a connection note and a message is created for Contoso with no offer

#### Scenario: Referral request on an offer
- **WHEN** the owner requests a referral-request draft from a Contoso offer
- **THEN** the draft is attached to that offer and cites the offer's role

#### Scenario: Ungrounded figure
- **WHEN** the model writes a figure not found in the CV, profile, research or offer
- **THEN** it is replaced with "[VERIFY: …]" and listed under "verify before sending"

### Requirement: Outreach drafts keep people out of the model
Outreach draft prompts SHALL contain no person's name or contact details. Drafts SHALL address the person as "[NAME]", and copying a draft for a chosen person SHALL fill in that person's first name locally. Job Radar SHALL never send, connect or message.

#### Scenario: Copy for a person
- **WHEN** the owner copies a decision-maker draft for Jane Roe
- **THEN** the copied text says "Jane" where the draft says "[NAME]", and the prompt sent to the model contained neither "Jane" nor "Roe"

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
