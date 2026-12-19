# target-companies Specification

## Purpose
Keeps a list of companies the owner targets, with or without open roles, recording how each one could hire from the owner's home country and in which market it sits.

## Requirements

### Requirement: Target company list
The system SHALL let the owner mark any company as a target by giving it a status: researching, contacted, in process or parked. A target company SHALL exist whether or not it has offers, and SHALL stay a target until the owner removes the status.

#### Scenario: Company with no open role
- **WHEN** the owner adds "Contoso" as a target with status researching and Contoso has no offers
- **THEN** Contoso appears in the target list with status researching and "No open roles"

#### Scenario: Company known from an offer
- **WHEN** an offer from "Fabrikam" was ingested and the owner sets Fabrikam's status to contacted
- **THEN** Fabrikam appears in the target list with its existing offers linked

#### Scenario: No longer a target
- **WHEN** the owner removes Fabrikam's target status
- **THEN** Fabrikam leaves the target list, and its offers, people and research stay unchanged

### Requirement: Company fields
A target company SHALL hold: website, careers page, ATS (Greenhouse, Lever, Ashby, Workable, other or unknown) with its board slug, HQ country and city, sector, size, work mode, fit from 1 to 5 with a reason, and a note. Every field except the name SHALL be optional.

#### Scenario: Partial record
- **WHEN** the owner saves Contoso with only a name, a website and fit 4 "Agentic product, TypeScript stack"
- **THEN** the record is saved and the empty fields show as not set

### Requirement: Hiring from the home country
A target company SHALL record how it hires in the owner's home country (local entity, Employer of Record, contractor, unknown), and as separate values whether it hires remotely from the home country, offers visa sponsorship, and offers relocation support, each yes, no or to confirm. Each value SHALL accept evidence: a quote or a link.

#### Scenario: Recorded with evidence
- **WHEN** the owner sets Contoso to "Employer of Record" with the link to its careers FAQ
- **THEN** the company shows "Employer of Record" with that link as evidence

#### Scenario: Remote-first is not remote from home
- **WHEN** the owner sets Fabrikam's work mode to remote-first and leaves "hires remotely from the home country" unset
- **THEN** Fabrikam shows work mode "remote-first" and "Remote from <home country>: to confirm"

### Requirement: Unverified values are shown as to confirm
The system SHALL show every unset hiring value as "to confirm" and SHALL never fill it from other fields, from the company's offers or from a model.

#### Scenario: New company
- **WHEN** the owner adds a company with only its name
- **THEN** hiring route, remote from home, sponsorship and relocation all show "to confirm"

### Requirement: Markets
Each target company SHALL belong to one market chosen by the owner: remote from the home country, UK (sponsorship only), Switzerland, or other. The list SHALL filter by market and by status, and SHALL show the count per market and per status.

#### Scenario: Counting by market
- **WHEN** the list has 30 companies in remote from home, 20 in UK and 10 in Switzerland
- **THEN** each market tab shows its count and the total is 60

#### Scenario: UK company without sponsorship
- **WHEN** a company in the UK market has sponsorship set to "no"
- **THEN** the company shows a warning that the UK market needs sponsorship

### Requirement: Adding companies
The owner SHALL be able to add one company with a form, or several by pasting lines of a name optionally followed by a website. Pasted companies SHALL be added as researching. Before saving, the system SHALL show which lines match an existing company and SHALL NOT create duplicates: a line matching a known company that is not a target SHALL make it a target (researching, with the market chosen in the paste), and a line matching a company already in the target list SHALL leave it as it is.

#### Scenario: Pasting a list
- **WHEN** the owner pastes three lines, one of which is "Fabrikam Inc" and Fabrikam is already a target
- **THEN** the preview shows two new companies and "Fabrikam: already a target", and saving adds only the two new ones

#### Scenario: Pasting a company known from offers
- **WHEN** the owner pastes "Contoso", known from an offer but not a target
- **THEN** the preview shows "Contoso: in Job Radar, becomes a target", and saving makes Contoso a researching target without creating another company

### Requirement: Offers linked to their company
Offers SHALL link to a company by normalized name or by any alias of it. The company detail SHALL list its offers with their score, eligibility and state, and the offer detail SHALL link to its company.

#### Scenario: Offer under an alias
- **WHEN** "Contoso Labs" was merged into "Contoso" and a new offer arrives from "Contoso Labs"
- **THEN** the offer links to Contoso

### Requirement: Merging companies
The owner SHALL be able to merge one company into another. Offers, people, research, history and aliases SHALL move to the kept company, the merged name SHALL become an alias, and the kept company's fields SHALL win where both are set.

#### Scenario: Merge two records
- **WHEN** the owner merges "Contoso Labs" (two offers, one person) into "Contoso"
- **THEN** Contoso has those two offers and that person, "Contoso Labs" is an alias, and Contoso Labs no longer appears in lists

### Requirement: Company history
The system SHALL keep a dated history per target company of status changes, merges and field changes to hiring values.

#### Scenario: Status change recorded
- **WHEN** the owner moves Contoso from researching to contacted
- **THEN** Contoso's history shows the change with its date

### Requirement: Company lead from a hiring post
Saving a pasted hiring post with "Add the company as a target" SHALL make the company a researching target, matching a known company instead of creating a duplicate, and leaving a company already in the target list with its status. The option SHALL be checked by default and SHALL be required when no role is saved as an offer. The company's history SHALL show a "Hiring post" entry with the post text, its link when given, and the date.

#### Scenario: Post with no clear role
- **WHEN** the owner pastes "We are growing the Fabrikam engineering team this quarter, reach out" and saves
- **THEN** Fabrikam becomes a researching target and its history shows the hiring post

#### Scenario: Company already a target
- **WHEN** the post is from Contoso and Contoso is a target with status contacted
- **THEN** Contoso stays contacted and its history gains the hiring post
