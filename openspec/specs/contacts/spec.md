# contacts Specification

## Purpose
Keep the people behind each offer (recruiters, hiring managers, referrals) with their contact details next to the offer and its company, locally and privately.

## Requirements

### Requirement: People on an offer
The system SHALL let the owner add a person to any offer, applied or not, with a required name and optional role, company, LinkedIn URL, email, phone, other contact and note. A new person added from an offer SHALL default to the offer's company, and a person MAY be linked to offers of any company. The owner SHALL be able to edit a person and remove a person from an offer. Adding and removing SHALL be recorded in the offer's timeline.

#### Scenario: Add a recruiter
- **WHEN** the owner adds "Jane Roe", role "Recruiter", LinkedIn "https://www.linkedin.com/in/jane-roe" to a Contoso offer they have not applied to
- **THEN** the offer's People list shows Jane Roe and the timeline shows "Added Jane Roe (Recruiter)"

#### Scenario: Invalid LinkedIn link
- **WHEN** the LinkedIn field holds a URL whose host is not linkedin.com
- **THEN** the person is not saved and the field shows the error

#### Scenario: Remove from offer
- **WHEN** the owner removes Jane Roe from the offer
- **THEN** she is no longer listed on that offer, she stays in the owner's people, and the timeline shows "Removed Jane Roe"

#### Scenario: Agency recruiter on offers of two companies
- **WHEN** Jane Roe works at Northwind Talent and the owner links her to a Contoso offer and a Fabrikam offer
- **THEN** both offers list Jane Roe, and her company stays Northwind Talent

### Requirement: People known at a company
The system SHALL list, on an offer, the people who work at the offer's company or are linked to its other offers, and let the owner add one of them to this offer without typing the details again.

#### Scenario: Second offer at the same company
- **WHEN** Jane Roe was added to one Contoso offer and the owner opens another Contoso offer
- **THEN** "Known at Contoso" lists Jane Roe with "Add to this offer"

### Requirement: Contact details stay manual and private
The system SHALL show a LinkedIn URL as a link that opens in the browser, and SHALL offer Copy for email, phone and other contact. It SHALL never send, connect or message anyone. People's details SHALL stay in the local database, SHALL never be written to logs, and SHALL never be included in LLM prompts.

#### Scenario: Contacting a person
- **WHEN** the owner wants to write to Jane Roe
- **THEN** they open her LinkedIn or copy her email, and Job Radar makes no request to LinkedIn or any mail server

#### Scenario: Interview prep for an offer with people
- **WHEN** an interview prep plan is generated for an offer with people
- **THEN** the prompt contains none of their names or contact details

### Requirement: Find and link an existing person
The system SHALL let the owner search all their people from an offer, by name, email, LinkedIn, other contact or company, and link the chosen person to the offer. When no one matches, the owner SHALL be able to create a new person from the typed name.

#### Scenario: Link an existing recruiter
- **WHEN** the owner types "jane" in "Add person" on a Fabrikam offer and Jane Roe of Northwind Talent exists
- **THEN** Jane Roe is listed with her company, and choosing her links her to the offer and records "Added Jane Roe (Recruiter)"

#### Scenario: Nobody matches
- **WHEN** the owner types "Sam Lee" and no person matches
- **THEN** "Create Sam Lee" opens the person form with the name filled in

### Requirement: Duplicate people
The system SHALL refuse to create or save a person whose LinkedIn profile or email already belongs to another person, ignoring case, the `www` or country subdomain, query strings and trailing slashes. It SHALL show the existing person's name and offer to use that person instead.

#### Scenario: Same LinkedIn profile
- **WHEN** Jane Roe exists with "https://www.linkedin.com/in/jane-roe" and the owner creates "J. Roe" with "https://es.linkedin.com/in/Jane-Roe/"
- **THEN** nothing is saved, the form says Jane Roe already has this LinkedIn profile, and "Use Jane Roe" links her to the offer

### Requirement: People page
The system SHALL provide a People page that lists every person with their role, company, contacts and the offers they are linked to, with a search over name, email, LinkedIn, other contact and company, and editing as on an offer.

#### Scenario: Browse people
- **WHEN** the owner opens People and searches "northwind"
- **THEN** Jane Roe is listed with her company Northwind Talent and links to the Contoso and Fabrikam offers she is on

### Requirement: Merge and delete people
The system SHALL let the owner merge two people from the People page, keeping one: the other's offer links move to the one kept, the kept person's empty fields are filled from the other, and the other is deleted. The owner SHALL be able to delete a person after confirming: the person leaves every offer, and existing timeline entries stay unchanged.

#### Scenario: Merge a duplicate
- **WHEN** "Jane Roe" (LinkedIn, on a Contoso offer) and "Jane R." (email, on a Fabrikam offer) are merged keeping Jane Roe
- **THEN** one Jane Roe remains with both the LinkedIn and the email, linked to both offers

#### Scenario: Delete a person
- **WHEN** the owner deletes Jane Roe and confirms
- **THEN** she is gone from the People page and from every offer, and the offers' timelines still show "Added Jane Roe (Recruiter)"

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
