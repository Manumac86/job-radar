## ADDED Requirements

### Requirement: Person kind
Each person SHALL have a kind: decision maker, recruiter, peer, other, or not set. When the role clearly names a decision-maker or recruiter title, the system SHALL suggest that kind and the owner SHALL confirm or change it.

#### Scenario: Suggested from the role
- **WHEN** the owner adds Jane Roe with role "VP Engineering"
- **THEN** the kind "decision maker" is pre-selected and saved only when the owner confirms

#### Scenario: Unclear role
- **WHEN** the role is "Builder of things"
- **THEN** no kind is suggested and the kind stays not set

### Requirement: People at a company
The company detail SHALL list the company's people grouped by kind, and the companies list SHALL show each company's count of decision makers, recruiters and peers.

#### Scenario: Target with no decision maker
- **WHEN** Contoso has two recruiters and no decision maker
- **THEN** the companies list shows "0 DM · 2 R · 0 peers" for Contoso

### Requirement: People from pasted text
The owner SHALL be able to paste text with one person per line ("Name — Role", "Name, Role", or a name line followed by a headline line) for a company. The system SHALL parse it without any model, show an editable preview with suggested kinds and known people matched, and save only what the owner confirms.

#### Scenario: Pasting three people
- **WHEN** the owner pastes "Jane Roe — VP Engineering", "John Doe — Technical Recruiter" and "Ana Diaz — Senior Engineer" for Contoso, and John Doe already exists at Contoso
- **THEN** the preview shows two new people with kinds decision maker and peer, and John Doe as known; saving adds the two

#### Scenario: No automation
- **WHEN** people are added from pasted text
- **THEN** Job Radar makes no request to LinkedIn or any other site

### Requirement: Contact log
The owner SHALL be able to record a contact by hand with date, person, channel (LinkedIn, email, phone, event, other), kind (first message, follow-up, reply received) and an optional note. The log SHALL show on the person, on the person's company and on the linked offer when there is one.

#### Scenario: First message logged
- **WHEN** the owner logs a first message to Jane Roe on LinkedIn today
- **THEN** Jane Roe's and Contoso's logs show it with today's date

### Requirement: Outreach follow-ups
When a first message or follow-up to a person has no reply logged after the number of days in `notifications.outreach_follow_up_days` (default 5, empty to disable), the system SHALL send one follow-up reminder for that person. Logging a reply or a new follow-up SHALL reset it.

#### Scenario: No reply after five days
- **WHEN** a first message to Jane Roe was logged five days ago with no reply
- **THEN** one follow-up reminder names Jane Roe and Contoso, and no second one is sent for the same message

#### Scenario: Reply received
- **WHEN** the owner logs "reply received" from Jane Roe on day three
- **THEN** no reminder is sent for that message
