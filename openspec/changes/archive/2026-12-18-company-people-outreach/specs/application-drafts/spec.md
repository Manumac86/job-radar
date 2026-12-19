## ADDED Requirements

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
