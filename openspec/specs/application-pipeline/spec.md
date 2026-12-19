# application-pipeline Specification

## Purpose
Tracks each application from applied to outcome on a kanban board, with interviews, next steps, interview prep, follow-up reminders and response patterns.

## Requirements

### Requirement: Offer triage states
The system SHALL keep each offer in one triage state: new, shortlisted, dismissed, filtered or archived. Dismissing SHALL ask for an optional reason.

#### Scenario: Shortlist an offer
- **WHEN** the owner shortlists a new offer
- **THEN** its state becomes shortlisted and it appears in the Shortlist view

### Requirement: Application stages
The system SHALL track each application through these stages: applied, screening call, technical interview, take-home or test task, fit or culture interview, final interview, offer received, accepted, and the closing states rejected (by them), declined (by me), withdrawn and no response. The owner SHALL be able to add custom stages in Settings.

#### Scenario: Move to technical interview
- **WHEN** the owner moves an application from screening call to technical interview
- **THEN** the stage changes and the transition is recorded in its timeline with date and optional note

#### Scenario: No response after 14 days
- **WHEN** an application stays in "applied" for 14 days without any update
- **THEN** the system suggests marking it "no response" and offers a follow-up reminder

### Requirement: Interviews and next steps
The system SHALL let the owner record interviews (type, date and time with time zone, interviewers, link, prep notes, outcome) and one current next step per application with a due date.

The application drawer SHALL open on:
1. the stage and the next step;
2. the last three timeline entries (notes, emails, stage changes);
3. the people;
4. interview prep;
5. interviews.

The forms to add an interview and to record an engagement SHALL open on demand. The engagement form SHALL be offered only for contract or freelance work, or from "offer received" on.

#### Scenario: Interview tomorrow
- **WHEN** an interview is scheduled within the next 24 hours
- **THEN** it appears on Today and a reminder notification is sent once

#### Scenario: Drawer opens on the next step
- **WHEN** the owner opens an application with a next step due today and two notes
- **THEN** the drawer shows the stage, the next step with its date and the two notes before anything else, with no interview or engagement form open

#### Scenario: Full-time role
- **WHEN** the owner opens a full-time application in "technical interview"
- **THEN** the drawer offers no engagement form

### Requirement: Engagement details
For accepted freelance or contract work the system SHALL record rate, currency, weekly hours, start date and client contact, so that active engagements and total committed hours are visible.

#### Scenario: Capacity warning
- **WHEN** committed weekly hours across active engagements exceed the profile's weekly capacity
- **THEN** Today shows a capacity warning

### Requirement: Timeline
The system SHALL keep an append-only timeline per offer and application of state changes, notes, drafts, interviews and emails matched to the application, marking which changes were made automatically from an email or from MyGreenhouse and which were undone. The owner SHALL be able to add a note to any offer at any time, from the offer page or the pipeline drawer, without changing its stage.

#### Scenario: Review history
- **WHEN** the owner opens an application
- **THEN** the timeline lists every change in chronological order

#### Scenario: Change made from an email
- **WHEN** an email moved the application to Technical interview
- **THEN** the timeline shows the email entry and the stage change labelled "from email", with an Undo action while it can still be undone

#### Scenario: Change made from MyGreenhouse
- **WHEN** MyGreenhouse showed the application as rejected
- **THEN** the timeline shows the portal status and the stage change labelled "from MyGreenhouse", with an Undo action while it can still be undone

#### Scenario: Note on an offer without an application
- **WHEN** the owner adds the note "Contacted on Telegram" to an offer they have not applied to
- **THEN** the offer's timeline shows the note with its date, and the offer's triage and stage do not change

#### Scenario: Note from the pipeline drawer
- **WHEN** the owner adds a note in an application's drawer without choosing another stage
- **THEN** the note appears in the timeline and the application stays in its stage

### Requirement: Interview prep
The system SHALL generate an interview preparation plan with the drafting model, counted against the daily drafts cap, when an application moves to an interview stage (a built-in interview stage, or a custom stage whose label names an interview) that has no plan yet, and on demand from the application sheet. The plan SHALL contain the focus of the round, likely questions with why they are asked and an answer outline, strengths to highlight with evidence from the CV, gaps to prepare, questions to ask and a checklist. Figures not found in the CV, profile or offer SHALL be replaced with "[VERIFY: …]" and listed. The owner SHALL be notified when an automatic plan is ready; a failed generation SHALL NOT block the stage change.

#### Scenario: Moving to a technical interview
- **WHEN** the owner drags an application to "Technical interview"
- **THEN** a plan for that round is generated in the background, shown in the application sheet, and an "Interview prep ready" notification is sent

#### Scenario: Ungrounded figure
- **WHEN** an answer outline says "cut latency by 40%" and 40% is not in the CV
- **THEN** it reads "[VERIFY: 40%]" and appears under "Check before the interview"

### Requirement: Follow-up reminders
The system SHALL send a "follow_up" notification when an application has stayed in "Applied" with no update for each number of days in `notifications.follow_up_days` (default [7], up to five values, empty to disable). Each threshold SHALL fire once per period of inactivity; any update to the application resets the clock, and a late start sends only the largest threshold reached.

#### Scenario: Seven days without news
- **WHEN** an application has had no update for 7 days and the list is [7, 14]
- **THEN** one reminder is sent, and another only after 14 days if still without news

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

### Requirement: Company research in interview prep
When an interview prep plan is generated and no company profile younger than 30 days exists, the system SHALL request research first (within the research cap) and SHALL include the profile's product summary, stage, recent news and red flags in the plan, with sources. If research is unavailable, the plan SHALL be generated without it and say so.

#### Scenario: Prep with recent news
- **WHEN** an application moves to technical interview and the company announced a product launch last month
- **THEN** the prep plan has a "Company context" section mentioning the launch with its source link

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

### Requirement: Status updates from MyGreenhouse
The system SHALL read the status of the owner's applications listed in MyGreenhouse and match each to a Job Radar application by Greenhouse job, offer link, or company and title. An application with no match SHALL be created on its submitted date, and an ambiguous match SHALL become a suggestion.

#### Scenario: Applied outside Job Radar
- **WHEN** MyGreenhouse lists an application the owner sent without Job Radar
- **THEN** an application is created at Applied on the submitted date, with the note "Applied through Greenhouse"

#### Scenario: Two applications at one company
- **WHEN** MyGreenhouse lists two applications at Northwind for different jobs
- **THEN** each updates only the application for its own Greenhouse job

### Requirement: MyGreenhouse status rules
A changed MyGreenhouse status SHALL update the pipeline with the same rules as email replies: forward moves and Rejected are applied automatically with Undo, never Accepted, Declined or Withdrawn. Unknown statuses and applications Greenhouse only marks inactive SHALL become suggestions. An unchanged status SHALL change nothing.

#### Scenario: Rejected in the portal
- **WHEN** MyGreenhouse shows a Rejected stage for Northwind's application
- **THEN** the application moves to Rejected, marked "from MyGreenhouse", with Undo

#### Scenario: Inactive in the portal
- **WHEN** MyGreenhouse only marks Northwind's application inactive, which can also mean the job closed
- **THEN** moving it to Rejected is suggested and nothing moves until the owner applies it

#### Scenario: Already updated from an email
- **WHEN** an email already moved the application to Rejected before the portal shows it
- **THEN** the portal status changes nothing and sends no second alert

### Requirement: Snooze an offer
The owner SHALL be able to snooze a new or shortlisted offer until a chosen day: tomorrow, in 3 days, in a week, or a date. A snoozed offer SHALL keep its triage state. It SHALL be left out of the offers to review and of the triage view until that day, and the offers list SHALL count it ("snoozed 2"), with a filter to show it. On the chosen day, it SHALL come back to the offers to review, and its timeline SHALL record the snooze and the return. Snoozing SHALL make no LLM call.

#### Scenario: Snooze for 3 days
- **WHEN** the owner snoozes a new offer for 3 days
- **THEN** it leaves the triage view and Today's offers to review, stays "New", and returns to both 3 days later

#### Scenario: Unsnooze
- **WHEN** the owner opens a snoozed offer and chooses "Unsnooze"
- **THEN** it returns to the offers to review at once

### Requirement: Target company follows the application
When an application is created for an offer whose company is a target with status researching or contacted, the system SHALL move the company to "in process" and note it in the company's history. The system SHALL never move a target company's status backwards automatically.

#### Scenario: Applying at a researched company
- **WHEN** Contoso is a target with status contacted and the owner marks a Contoso offer as applied
- **THEN** Contoso's status becomes in process and its history says why

#### Scenario: Parked company
- **WHEN** Fabrikam is parked and an application is recorded for a Fabrikam offer
- **THEN** Fabrikam stays parked

### Requirement: Conversations with a human
The owner SHALL be able to log a conversation with a human (recruiter call, hiring-manager call, technical conversation or other) with its date, an optional person and an optional note, linked to one or more applications. The form SHALL offer the other open applications at the same company for linking. Each linked application SHALL list the conversation.

#### Scenario: One call about four applications
- **WHEN** the owner logs a recruiter call on Repostline's first application and also ticks the three other open Repostline applications
- **THEN** one conversation is stored, linked to the four applications, and each application shows it

#### Scenario: Conversation removed
- **WHEN** the owner removes a conversation
- **THEN** it no longer shows on any of its applications

### Requirement: Conversations keep stages
Logging, editing or removing a conversation SHALL NOT change any application's stage.

#### Scenario: Stage unchanged
- **WHEN** the owner logs a conversation on an application in "Applied"
- **THEN** the application stays in "Applied"

### Requirement: Response patterns by market and eligibility
"What gets responses" SHALL also group applications by market (home country, UK, US/Canada, rest of Europe, worldwide, other, unknown) and by eligibility status, using the latest score of each application's offer. Applications whose offer has no eligibility status SHALL be grouped as "Unknown".

#### Scenario: Comparing markets
- **WHEN** the owner opens "What gets responses" and picks "Market"
- **THEN** each market shows applications, replies, interviews and response rate, highest rate first

#### Scenario: Comparing eligibility
- **WHEN** the owner picks "Eligibility"
- **THEN** "Eligible", "Sponsorship available", "Likely not eligible", "Not eligible" and "Unknown" each show applications, replies, interviews and response rate

### Requirement: Score calibration report
"What gets responses" SHALL show, for each market and for all markets, the applications in each score band (80+, 70–79, 60–69, below 60) with replies, screenings and screening rate, side by side for the current scoring version and the previous one. A screening SHALL be an application that reached a screening call or a later interview stage. Fewer than 15 applications SHALL be noted.

#### Scenario: Comparing old and new scores
- **WHEN** applications have both a previous and a current score
- **THEN** the report shows each band's screening rate under both, per market

#### Scenario: Only old scores
- **WHEN** no application has been rescored yet
- **THEN** the report shows the previous score only and says the backfill has not reached them

### Requirement: Response patterns by critical requirements
"What gets responses" SHALL also group applications by critical-requirement coverage: all met, some partly met, one missing, two or more missing, and unknown for offers scored before this change.

#### Scenario: Comparing coverage
- **WHEN** the owner picks "Critical requirements"
- **THEN** each group shows applications, replies, interviews and response rate, highest rate first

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
