# candidate-profile Specification

## Purpose
Holds the owner CV, preferences and skills that scoring, filtering and drafting read, editable from the app and validated on every change.

## Requirements

### Requirement: Profile as local files
The system SHALL load the candidate profile from local files: a CV in Markdown and a preferences file containing target roles, offers (service lines), skills, minimum hourly rate per currency, minimum day rate, weekly capacity in hours, accepted work locations and time zones, preferred engagement types (contract, part-time, full-time), include keywords and exclude keywords.

#### Scenario: Profile loads at startup
- **WHEN** the worker starts and both profile files are present and valid
- **THEN** the profile is available to scoring and drafting, and its last-loaded time is shown in Settings

#### Scenario: Invalid preferences file
- **WHEN** the preferences file fails schema validation
- **THEN** the worker refuses to score, logs the exact field errors, and Settings shows the errors

### Requirement: Profile editing from the UI
The system SHALL let the owner view and edit the CV and preferences from a Settings screen, saving them back to the same local files.

#### Scenario: Edit minimum rate
- **WHEN** the owner changes the minimum hourly rate and saves
- **THEN** the file is updated and offers ingested afterwards are scored with the new value

### Requirement: Rescore on profile change
The system SHALL allow the owner to rescore open offers (not archived, not applied) after a profile change.

#### Scenario: Rescore after editing keywords
- **WHEN** the owner clicks "Rescore open offers"
- **THEN** every open offer gets a new score and the previous score remains in its history

### Requirement: Preferences form with YAML view
The system SHALL offer the preferences as a form covering every preference field except per-source settings, and as the raw YAML file, switchable in one place. Both views SHALL edit the same file and SHALL validate it with the same rules before writing; an invalid result MUST NOT be written.

#### Scenario: Add a target role from the form
- **WHEN** the owner adds "Staff AI Engineer" to target roles in the form and saves
- **THEN** preferences.yaml lists the new role and switching to the YAML view shows it

#### Scenario: Edit in YAML, see it in the form
- **WHEN** the owner adds a skill in the YAML view, saves and switches to the form
- **THEN** the form's skills list includes it

#### Scenario: Invalid form value
- **WHEN** the owner sets the possible threshold above the strong threshold and saves
- **THEN** nothing is written and the field shows "possible must be lower than strong"

#### Scenario: Per-source settings
- **WHEN** preferences.yaml has a sources block
- **THEN** the form does not show it, says it is edited in the YAML view, and saving the form leaves it unchanged

### Requirement: Form saves keep the file's formatting
Saving from the form SHALL change only the fields the owner edited and SHALL keep the file's comments, key order and the formatting of untouched fields.

#### Scenario: Comment kept
- **WHEN** a comment sits next to service_lines and the owner changes only the weekly capacity in the form
- **THEN** the saved file differs only in the capacity value and the comment remains

#### Scenario: Removing an optional field
- **WHEN** the owner clears the optional target hourly rates in the form and saves
- **THEN** the target_hourly key is removed from the file and the file still validates

### Requirement: Unsaved changes between views
The system SHALL ask the owner to save or discard unsaved changes before switching between the form and the YAML view, and SHALL NOT switch from the YAML view to the form while the YAML text is invalid.

#### Scenario: Switch with unsaved form changes
- **WHEN** the owner edits a field in the form and switches to YAML without saving
- **THEN** the app asks to save or discard, and the YAML view shows the file as saved after the choice

#### Scenario: Invalid YAML blocks the form
- **WHEN** the YAML text has a wrong indentation and the owner switches to the form
- **THEN** the switch is refused and the field errors are shown

### Requirement: CV variants
The system SHALL let the owner keep named CV variants beside the master CV as local Markdown files, each with a name and a short "use for" description. The master CV remains the complete, authoritative CV. With no variants, the system SHALL behave as with a single CV.

#### Scenario: Variants load with the profile
- **WHEN** the profile folder holds the master CV and two valid variants "AI Engineer" and "Tech Lead"
- **THEN** both variants are available to scoring and drafting, and Settings lists them with their "use for" text

#### Scenario: Invalid variant
- **WHEN** a variant file has no name or an empty body
- **THEN** that variant is ignored, the other variants still load, and Settings shows the error for that file

#### Scenario: No variants
- **WHEN** the profile folder holds only the master CV
- **THEN** scoring, drafts and applications behave as before and no CV recommendation is shown

### Requirement: CV variant editing from the UI
The system SHALL let the owner add, edit, rename and delete CV variants from Settings, saving them to the local profile folder. A variant SHALL be limited to 20,000 characters and the number of variants to 8.

#### Scenario: Add a variant
- **WHEN** the owner adds a variant named "Freelance" with a "use for" line and text, and saves
- **THEN** a variant file is created in the profile folder and the variant appears in the list

#### Scenario: Delete a variant used by applications
- **WHEN** the owner deletes a variant that past applications recorded as sent
- **THEN** the file is removed and those applications keep showing the variant's name

### Requirement: Refresh CV recommendations
The system SHALL let the owner refresh CV recommendations after changing variants, re-scoring only shortlisted offers that have no application, within the daily scoring cap. Changing variants alone SHALL NOT re-score every open offer.

#### Scenario: Refresh after adding a variant
- **WHEN** the owner adds a variant and clicks "Refresh CV recommendations"
- **THEN** shortlisted offers without an application are queued for scoring, the count is shown, and other offers keep their current score

#### Scenario: Over the daily cap
- **WHEN** the refresh queues more offers than the remaining daily scoring cap
- **THEN** the offers over the cap wait as "awaiting score" until the next day, as for any other scoring

### Requirement: Example seed profile
The bundled seed profile SHALL describe a fictional candidate and SHALL contain no real person's data. While the live CV is identical to the seed CV, the dashboard and Settings SHALL show "This is the example profile" with a link to edit it.

#### Scenario: Fresh install
- **WHEN** a new user starts the app for the first time
- **THEN** the profile is the fictional example, and the dashboard shows the notice with a link to the profile editor

#### Scenario: Profile replaced
- **WHEN** the user saves their own CV
- **THEN** the notice disappears

### Requirement: Weekly targets
The preferences SHALL hold weekly targets for new target companies, applications, recruiter contacts, decision-maker contacts, peer connections, follow-ups, posts and comments, each a whole number from 0 to 100. Defaults SHALL be 15, 10, 10, 10, 5, 10, 2 and 15. The owner SHALL be able to edit them in Settings.

#### Scenario: Defaults
- **WHEN** the preferences have no weekly targets
- **THEN** the weekly plan uses 15, 10, 10, 10, 5, 10, 2 and 15

#### Scenario: Target edited
- **WHEN** the owner sets applications to 6 in Settings and saves
- **THEN** the weekly plan shows a target of 6 applications

### Requirement: Interview material in the profile
The profile SHALL include an optional interview file holding the story bank, career answers and questions to ask. It SHALL be validated like the other profile files, editable from Settings, and the example seed profile SHALL include a fictional one.

#### Scenario: Missing file
- **WHEN** the profile has no interview file
- **THEN** the profile loads and the story bank, career answers and questions are empty

#### Scenario: Invalid story
- **WHEN** a story has a theme that is not in the list
- **THEN** Settings shows the exact field error and the other stories still load

### Requirement: Pay ranges per scenario
The preferences SHALL hold optional pay ranges for four scenarios: remote from the home country, UK and Switzerland (yearly gross), and freelance (day rate), each with a minimum, a maximum and a currency. The minimum SHALL be lower than the maximum. The owner SHALL be able to edit them in Settings.

#### Scenario: Single figure refused
- **WHEN** the owner saves the UK range with minimum 90000 and maximum 90000
- **THEN** Settings refuses it with "Give a range: the minimum must be lower than the maximum"

#### Scenario: Day rate below the scoring minimum
- **WHEN** the freelance range starts at 350 and the minimum day rate for scoring is 400
- **THEN** Settings saves it and warns that the range starts below the scoring minimum

### Requirement: Reply facts
The preferences SHALL hold optional reply facts: a location line, working hours and time-zone overlap, start availability, phone, preferred call slots and LinkedIn URL, editable in Settings. They SHALL stay in the local profile and SHALL never be logged.

#### Scenario: Facts saved
- **WHEN** the owner saves start availability "two weeks' notice"
- **THEN** quick replies use "two weeks' notice" for the start date

### Requirement: Work authorization and sponsorship
The profile SHALL state the regions where the owner has the right to work and whether the owner is open to relocation with visa sponsorship (default no). Any region not listed SHALL count as no right to work. The owner SHALL edit both in Settings, where the regions appear as a list with common choices (EU/EEA, UK, US, Canada, Switzerland) and free entries.

#### Scenario: Right to work edited in the app
- **WHEN** the owner adds "EU/EEA", leaves "UK" and "US" out, turns on "Open to relocation with visa sponsorship" and saves
- **THEN** the preferences file records the EU/EEA right to work and the sponsorship openness, and offers scored afterwards use them

#### Scenario: Existing profile without the new field
- **WHEN** a profile written before this change is loaded
- **THEN** it loads without error, its work-authorization list is kept as the right-to-work list, and sponsorship openness is off

### Requirement: Score weights
The preferences SHALL hold one weight per sub-score, from 0 to 100, with Job Radar's defaults when absent. At least one weight SHALL be above 0. The owner SHALL edit them in Settings → Scoring.

#### Scenario: Profile without weights
- **WHEN** a profile written before this change is loaded
- **THEN** it uses the default weights

#### Scenario: All weights zero
- **WHEN** the owner sets every weight to 0 and saves
- **THEN** the form refuses the value and the file is not written

### Requirement: Apply review level
The preferences SHALL hold the score below which "Mark as applied" shows the recruiter view, from 0 to 100, with a default of 65, editable in Settings → Scoring.

#### Scenario: Level changed
- **WHEN** the owner sets the level to 55 and marks as applied an offer scoring 60
- **THEN** the dialog does not ask why, unless the offer is not eligible

### Requirement: CV results check
The owner SHALL be able to check the master CV or any CV variant from Settings. The check SHALL list every bullet in the experience entries that states no measurable result, found without any model: a bullet with no digit, percentage, amount or count word. For each listed bullet, it SHALL show one question suggesting which result to ask the owner for. A suggested question SHALL contain no number. The check SHALL never change the CV.

#### Scenario: Bullet without a result
- **WHEN** a variant has the bullet "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system." and the owner clicks "Check"
- **THEN** that bullet is listed under "No measurable result" with a question such as "How many merchants used the dashboard?"

#### Scenario: Bullet with a result
- **WHEN** a bullet reads "cut page load time by half"
- **THEN** it is not listed

#### Scenario: Suggestion with a number
- **WHEN** the model's suggestion for a bullet is "Say it served 5,000 merchants"
- **THEN** the suggestion is discarded and the bullet is listed with "Ask yourself which result this work had"

### Requirement: CV consistency check
The same check SHALL compare the CV being checked with the master CV and with the story bank, and list contradictions in job titles, dates, stack and language level. Each contradiction SHALL quote the text from both sides word for word and name where the other side comes from (the master CV or a story's title). A contradiction whose quotes are not found verbatim SHALL be dropped. The master CV SHALL be compared with the story bank only.

#### Scenario: Stack contradiction
- **WHEN** a variant says "vector search with MongoDB Atlas" and the story "Search relaunch" says "we moved the embeddings to Milvus"
- **THEN** one stack contradiction is listed with both quotes and "Story: Search relaunch"

#### Scenario: Dates contradiction
- **WHEN** the master CV gives a role as "2021 – 2023" and a variant gives the same role as "2020 – 2023"
- **THEN** one dates contradiction is listed with both quotes and "Master CV"

#### Scenario: Invented quote
- **WHEN** the model returns a contradiction quoting text that is not in the variant
- **THEN** that contradiction is not shown

#### Scenario: No story bank
- **WHEN** the profile has no interview file and the owner checks a variant
- **THEN** the variant is compared with the master CV only, and the result says the story bank is empty

### Requirement: CV check results kept
The last result of each CV's check SHALL be kept and shown with its date. When the checked CV, the master CV or the story bank changes afterwards, the result SHALL be marked "Out of date: check again". A check SHALL be one model call counted in the daily budget, run only when the owner asks.

#### Scenario: CV edited after a check
- **WHEN** the owner checks a variant and then edits it
- **THEN** the result is still shown, marked "Out of date: check again"

#### Scenario: Daily budget reached
- **WHEN** the daily model budget is used up and the owner clicks "Check"
- **THEN** the results check without the questions is shown, and the page says the questions and the consistency check need budget tomorrow
