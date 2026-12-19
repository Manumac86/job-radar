## MODIFIED Requirements

### Requirement: CV sent with an application
When CV variants exist, an application SHALL record which CV was sent: a variant or the master CV. "Mark as applied" SHALL pre-select the variant of the sent draft, else the recommended variant, SHALL NOT confirm without a CV chosen, and the owner SHALL be able to change it later from the application.

#### Scenario: Pre-selected on apply
- **WHEN** the owner marks an offer as applied whose sent draft was written for "Tech Lead"
- **THEN** the application records "Tech Lead" as the CV sent

#### Scenario: Changed afterwards
- **WHEN** the owner opens the application and changes the CV sent to "Master CV"
- **THEN** the application records the master CV and the timeline notes the change

#### Scenario: Applications created before variants
- **WHEN** an application was created before any variant existed
- **THEN** it shows no CV sent and is grouped as "Unknown" in response patterns

#### Scenario: Nothing pre-selected
- **WHEN** the offer has no sent draft and no recommended variant
- **THEN** "Confirm applied" stays disabled until the owner picks a CV

## ADDED Requirements

### Requirement: Contact on an application
"Mark as applied" SHALL require a contact choice: none, recruiter contacted, hiring manager contacted, or referral. The owner SHALL be able to change it later from the application, and the timeline SHALL note the change.

#### Scenario: Contact recorded
- **WHEN** the owner marks an offer as applied and picks "Referral"
- **THEN** the application records "Referral" as its contact

#### Scenario: Contact made after applying
- **WHEN** the owner later changes the contact from "None" to "Recruiter contacted"
- **THEN** the application records it and the timeline notes the change

### Requirement: Recruiter view when marking as applied
When the offer's score is below the apply review level, or its eligibility is "not eligible" or "likely not eligible", "Mark as applied" SHALL show the eligibility and up to three items a recruiter will miss, and SHALL ask "Why apply anyway?" (referral, contact inside, deliberate bet) before confirming. The owner SHALL always be able to confirm, and the answer SHALL be recorded.

#### Scenario: Low score
- **WHEN** the review level is 65 and the owner marks as applied an offer scoring 58 with one missing must-have
- **THEN** the dialog shows the missing must-have and asks why; after "Deliberate bet" the application is created with that reason

#### Scenario: Not eligible
- **WHEN** the offer's eligibility is "not eligible" for "UK right to work required"
- **THEN** the dialog shows that reason with its quote and asks why before confirming

#### Scenario: Good fit
- **WHEN** the offer scores 82 and is eligible
- **THEN** the dialog asks only for the CV and the contact

### Requirement: Applications missing details
An open application (not in a closing stage) with no CV sent (when CV variants exist) or no contact SHALL show "Missing details" on its pipeline card and in the pipeline filtered to missing details. Any application missing them SHALL show them first in its drawer, which SHALL let the owner fill in both in one step.

#### Scenario: Recorded from the portal
- **WHEN** an application is created from a MyGreenhouse status with no CV or contact
- **THEN** its card shows "Missing details", and filling both in the drawer removes the mark

#### Scenario: Closed application
- **WHEN** a rejected application has no contact recorded
- **THEN** its card shows no mark and the missing-details filter leaves it out, but its drawer still asks for the details

### Requirement: Response patterns by contact
"What gets responses" SHALL also group applications by contact (none, recruiter contacted, hiring manager contacted, referral, unknown) and by the reason for applying (referral, contact inside, deliberate bet, none asked).

#### Scenario: Comparing contact
- **WHEN** the owner picks "Contact"
- **THEN** each contact type shows applications, replies, interviews and response rate, highest rate first
