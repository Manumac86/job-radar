## ADDED Requirements

### Requirement: Snooze an offer
The owner SHALL be able to snooze a new or shortlisted offer until a chosen day: tomorrow, in 3 days, in a week, or a date. A snoozed offer SHALL keep its triage state. It SHALL be left out of the offers to review and of the triage view until that day, and the offers list SHALL count it ("snoozed 2"), with a filter to show it. On the chosen day, it SHALL come back to the offers to review, and its timeline SHALL record the snooze and the return. Snoozing SHALL make no LLM call.

#### Scenario: Snooze for 3 days
- **WHEN** the owner snoozes a new offer for 3 days
- **THEN** it leaves the triage view and Today's offers to review, stays "New", and returns to both 3 days later

#### Scenario: Unsnooze
- **WHEN** the owner opens a snoozed offer and chooses "Unsnooze"
- **THEN** it returns to the offers to review at once

## MODIFIED Requirements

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
