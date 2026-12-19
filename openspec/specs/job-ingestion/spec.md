# job-ingestion Specification

## Purpose
Collects remote job offers and freelance projects from configured sources, normalizes and deduplicates them, filters them by keywords, remote policy and hidden companies, and imports offers from a link.

## Requirements

### Requirement: Configurable sources
The system SHALL support a registry of sources, each with a type, an enabled flag, a polling interval and source-specific settings. Supported types in this change: public ATS job boards (Greenhouse, Lever, Ashby, Workable) for the companies in Job Radar that have an ATS board and polling switched on, the Y Combinator startup jobs board (Work at a Startup), the Hacker News "Who is hiring" monthly thread, public remote-job feeds (RSS or JSON), job-alert emails read from a dedicated mailbox label, logged-in site adapters (see browser-sessions), and SimpleApply (CSV import and a logged-in adapter).

#### Scenario: Disable a source
- **WHEN** the owner disables a source in Settings
- **THEN** no further runs of that source happen and its existing offers remain visible

### Requirement: Scheduled polling
The system SHALL poll each enabled source at its interval, at most one concurrent run per source, and record every run with start time, end time, offers found, offers new and errors.

#### Scenario: Run history
- **WHEN** a source run finishes
- **THEN** the run appears in the source's run log with its counts and any error message

#### Scenario: Manual run
- **WHEN** the owner clicks "Run now" on a source
- **THEN** a run starts immediately unless one is already in progress, in which case the UI says so

### Requirement: Normalized offers
The system SHALL store every offer in one normalized shape: source, source URL, external id, title, company, company website, location and remote policy, accepted time zones or regions, engagement type, compensation (min, max, currency, period) when stated, posted date, description, required skills, application method and the raw payload. A company name that is only an identifier SHALL never be stored as the company: it is resolved from the job's source, or shown as "Unknown company".

#### Scenario: Missing compensation
- **WHEN** a source does not state compensation
- **THEN** compensation fields are empty and the offer is marked "rate unknown", never estimated as fact

#### Scenario: Company name that is an id
- **WHEN** a source gives the company "7c1f9a20 4b3e 4d8a 9F61 2e0b5c7d3a19" and the name cannot be resolved
- **THEN** the offer shows "Unknown company", and hidden-company rules and company research do not use the id

#### Scenario: Stored id corrected later
- **WHEN** an offer was stored with an id as its company and a later run sees the same job with the real name
- **THEN** the offer shows the real company name

### Requirement: Y Combinator startup jobs
The system SHALL ingest open roles from Y Combinator's public jobs board, without logging in, for the roles and title keywords configured in the preferences (defaults include engineering, AI/ML, engineering manager, CTO and Head of Engineering). Each offer SHALL also keep the YC batch, company one-liner, team size, equity range and visa or location terms when shown.

#### Scenario: Remote YC role open to Europe
- **WHEN** a YC company posts a remote full-stack role open to Europe
- **THEN** the offer is stored with its batch, salary and equity ranges, and is scored like any other offer

#### Scenario: US-only remote YC role
- **WHEN** a YC role is marked "Remote (US)" or requires US work authorization
- **THEN** the location terms are stored as stated so that scoring applies the eligibility cap

### Requirement: De-duplication
The system SHALL treat offers as duplicates when they share source and external id, or when company and normalized title match within 14 days across sources, keeping one offer and linking all its source URLs. Title normalization SHALL ignore trailing qualifiers that only state work mode or contract type, such as "Remote", "Contract" or "Full Time".

#### Scenario: Same role on two boards
- **WHEN** the same role at the same company arrives from an ATS board and a job-alert email
- **THEN** one offer exists with both source links

#### Scenario: Same role reposted with qualifiers
- **WHEN** a company has the open offer "Sr. Full-Stack Software Engineer, Remote" and, within 14 days, posts "🌍 Sr. Full-Stack Software Engineer, Remote- Contract"
- **THEN** no second offer is created and the new posting's link is added to the existing offer

#### Scenario: A qualifier word inside the title is kept
- **WHEN** offers "Contract Manager" and "Manager" arrive from the same company
- **THEN** they stay two offers

### Requirement: Keyword pre-filter
The system SHALL discard offers before any LLM call, recording them as "filtered" with the reason, when they match an exclude keyword (an exclude keyword written as "title:<word>" matches the title only), match none of the include keywords, have a title that contains none of the optional title keywords (role gate), or are on-site or hybrid while the profile is remote-only. A hybrid offer located in one of the owner's hybrid regions SHALL pass.

#### Scenario: Excluded offer
- **WHEN** an offer's title or description matches an exclude keyword
- **THEN** it is stored as filtered with the matched keyword and is not scored

#### Scenario: Title-only exclusion
- **WHEN** a senior offer's description mentions mentoring junior engineers and the exclude list has "title:junior"
- **THEN** the offer is not filtered

#### Scenario: Non-engineering role
- **WHEN** an offer titled "Enterprise Account Executive" mentions AI in its description and the title keywords are set
- **THEN** it is stored as filtered with the reason "Title is not a target role"

#### Scenario: Hybrid role in a hybrid region
- **WHEN** the profile is remote-only with hybrid regions [Spain, Madrid] and a hybrid offer is located in "Madrid, Spain"
- **THEN** the offer is not filtered and is scored

#### Scenario: Hybrid role elsewhere
- **WHEN** the same profile receives a hybrid offer located in "Berlin, Germany", or an on-site offer in Madrid
- **THEN** it is stored as filtered with the reason "Not remote (hybrid)" or "Not remote (onsite)"

### Requirement: Hidden companies
The system SHALL let the owner hide companies through a `keywords.exclude_companies` list in preferences, editable in Settings and extended by a "Hide company" action on an offer. A company matches as whole words, ignoring case. Offers from a hidden company SHALL be stored as filtered before any LLM call; when the list changes, open offers without an application SHALL be filtered or restored to match it.

#### Scenario: Hide a company from an offer
- **WHEN** the owner clicks "Hide company" on an offer from Crossover
- **THEN** "Crossover" is added to the list and every open Crossover offer is filtered with the reason "Excluded company \"Crossover\""

#### Scenario: Show a company again
- **WHEN** the owner removes a company from the list in Settings
- **THEN** its offers filtered only for that reason return to "new", and never-scored ones are queued for scoring

#### Scenario: Applied offers are kept
- **WHEN** a company is hidden and one of its offers already has an application
- **THEN** that offer stays in the pipeline unchanged

### Requirement: Polite fetching
The system SHALL identify public HTTP requests with a descriptive user agent, respect per-source minimum intervals, back off exponentially on HTTP 429 or 5xx, and stop a source for the day after 5 consecutive failures.

#### Scenario: Rate limited
- **WHEN** a source returns HTTP 429
- **THEN** the run retries later with backoff and the run log records the rate limit

### Requirement: Manual import from a link
The owner SHALL be able to add an offer by pasting its link (Offers → "Add from link"), optionally marking it as already applied with a date. The system SHALL make one read-only request without login or cookies: LinkedIn's public job page for LinkedIn links, otherwise the page itself, read through schema.org JobPosting data or, failing that, Claude on the page text. When the page cannot be read, the owner MAY paste the offer text instead. Local and private network links SHALL be refused.

#### Scenario: LinkedIn offer applied elsewhere
- **WHEN** the owner pastes a linkedin.com/jobs/view link and keeps "I already applied" checked
- **THEN** the offer is stored with its title, company, location, criteria and description, queued for scoring, and an application in "Applied" is created on that date

#### Scenario: Offer already known
- **WHEN** the link points to an offer Job Radar already has from any source (for example a LinkedIn alert email)
- **THEN** no duplicate is created; the existing offer is used and brought back if it was filtered or dismissed

#### Scenario: Owner's choice skips the pre-filter
- **WHEN** an imported offer would fail the keyword or remote pre-filter
- **THEN** it is still stored as new and scored, because the owner chose it

### Requirement: MyGreenhouse logged-in source
The system SHALL offer a "MyGreenhouse (logged-in)" source, disabled by default, that reads my.greenhouse.io with the owner's session from the isolated browser profile. Each run SHALL read the job search for each of the owner's search keywords and the roles recommended to the owner, and store them as normalized offers that keep the Greenhouse board and job id.

#### Scenario: Recommended role imported
- **WHEN** MyGreenhouse recommends a remote Staff Engineer role at Northwind
- **THEN** a run stores it as an offer from the MyGreenhouse source with its Greenhouse job link, and it is scored like any other offer

#### Scenario: Same job from a polled board
- **WHEN** the same Greenhouse job is already known from Northwind's board in companies.yaml
- **THEN** the MyGreenhouse run does not create a second offer

#### Scenario: Logged out
- **WHEN** a run lands on the MyGreenhouse sign-in page
- **THEN** the source is marked "session expired" and the owner is notified to log in again

### Requirement: MyGreenhouse stays read-only
The MyGreenhouse source SHALL follow the read-only, paced browsing rules of browser-sessions and SHALL NOT click apply, quick apply, dream job, save or withdraw controls. The owner SHALL log in by hand, including the emailed one-time code, which the system never sees or stores.

#### Scenario: Quick apply button on a card
- **WHEN** a recommended role shows a "Quick apply" button
- **THEN** the run reads the card without clicking it, and any attempt to click it is blocked by the guard

### Requirement: Job-alert emails from email accounts
The job-alert source SHALL read every enabled email account that has job alerts turned on, using that account's saved app password. In the account's alert folders it SHALL parse every message, falling back to model extraction for unknown senders or layouts. In INBOX, when the account asks for it, it SHALL parse only messages from known job-alert senders (LinkedIn, Upwork, Malt, Wellfound, Greenhouse) and SHALL NOT send any INBOX message to the model.

#### Scenario: Alerts in two mailboxes
- **WHEN** a LinkedIn alert arrives in the Gmail `job-alerts` label and a Greenhouse alert arrives in the iCloud INBOX, and both accounts have job alerts on (iCloud with "Also look in INBOX")
- **THEN** one run imports the offers from both emails and both messages stay unread

#### Scenario: Personal email in INBOX
- **WHEN** an INBOX message comes from a sender that is not a known job-alert sender
- **THEN** it is not parsed, not stored and not sent to the model

#### Scenario: The same alert in two mailboxes
- **WHEN** the same alert is forwarded to two accounts
- **THEN** its offers are imported once

#### Scenario: One account fails
- **WHEN** one account rejects the login during a run
- **THEN** the other accounts are still read and the run records an error naming the failed account

#### Scenario: Existing setup is kept
- **WHEN** the app starts with the old single-mailbox settings and `secrets/imap_app_password`
- **THEN** the email account with that address has job alerts on with that label as an alert folder (created from those settings if it did not exist), and the next run reads it without the owner re-entering anything

### Requirement: Read-only incremental alert reading
The job-alert source SHALL open folders read-only and never mark, move or delete mail. It SHALL read each account and folder incrementally, independently of the reply reader, starting the first time from the source's look-back window.

#### Scenario: Second run reads only new mail
- **WHEN** a run has read an alert folder and no new message has arrived since
- **THEN** the next run fetches no message from that folder

#### Scenario: Replies and alerts share INBOX
- **WHEN** an account reads INBOX both for replies and for alerts
- **THEN** each reader keeps its own position, so reading one never makes the other skip messages

### Requirement: Hybrid regions applied to open offers
The system SHALL re-apply the hybrid-region rule to open offers without an application when the owner's hybrid regions change: hybrid offers filtered only for not being remote that now match SHALL return to "new" and be queued for scoring, and hybrid offers that no longer match SHALL be filtered again.

#### Scenario: Add Spain to hybrid regions
- **WHEN** the owner adds "Spain" to hybrid regions and saves, and a hybrid offer in Barcelona, Spain was filtered as "Not remote (hybrid)"
- **THEN** the offer returns to "new" and is scored

#### Scenario: Remove Spain again
- **WHEN** the owner removes "Spain" and the Barcelona offer has no application
- **THEN** it is filtered again with the reason "Not remote (hybrid)"

### Requirement: SimpleApply CSV import
The owner SHALL be able to upload a SimpleApply "Export CSV" file in Offers → Import. Each row SHALL become a normalized offer of the SimpleApply source, with the CSV's Job URL as its link and the requirements summary as its description. Rows SHALL go through de-duplication, the keyword pre-filter and scoring like any polled offer. The file SHALL be read locally; no request is made to SimpleApply or to the job links.

#### Scenario: Import an export
- **WHEN** the owner uploads an export with 70 rows of which 5 are already known and 10 fail the pre-filter
- **THEN** 55 new offers are stored and queued for scoring, and the result shows 55 new, 5 already known, 10 filtered and 0 invalid

#### Scenario: Same role from an ATS board
- **WHEN** a row's company and title match an offer Job Radar already has from a Greenhouse or Ashby board within the de-duplication window
- **THEN** no duplicate is created and the SimpleApply link is added to the existing offer

#### Scenario: Re-importing the same file
- **WHEN** the owner uploads the same export twice
- **THEN** the second import creates no new offers

#### Scenario: Not a SimpleApply export
- **WHEN** the uploaded file lacks the Job Title, Company or Job URL columns, or is larger than 5 MB
- **THEN** nothing is imported and the dialog says which columns are missing or that the file is too large

#### Scenario: Invalid row
- **WHEN** a row has no title, no company, or a Job URL that is not an http(s) link
- **THEN** that row is skipped and counted as invalid, and the other rows are imported

### Requirement: SimpleApply match data is not a score
The system SHALL keep SimpleApply's match percentage and its status fields as source metadata only. They MUST NOT replace or influence Job Radar's own score.

#### Scenario: High SimpleApply match
- **WHEN** a row says "95%" match
- **THEN** the offer shows "SimpleApply match 95%" in its details and is scored by Job Radar as usual

### Requirement: Applications recorded by SimpleApply
When a SimpleApply row or match reports that the job was applied (a Date Applied, or an applied or interview status), the system SHALL record an application in "Applied" on that date, noted as applied through SimpleApply, unless the offer already has an application.

#### Scenario: Applied row
- **WHEN** a row has Date Applied 2026-11-10
- **THEN** the offer has an application in "Applied" dated 2026-11-10 with the note "Applied through SimpleApply"

#### Scenario: Already tracked
- **WHEN** the offer already has an application
- **THEN** no second application is created and the existing one is unchanged

### Requirement: SimpleApply logged-in source
The system SHALL provide a "SimpleApply (logged-in)" source that reads the owner's not-yet-applied job matches from the SimpleApply dashboard through the isolated browser profile, following every browser-sessions requirement. It SHALL be disabled by default, poll every 12 hours by default, and produce the same offers as the CSV import of the same matches.

#### Scenario: Run with a valid session
- **WHEN** the source runs and the owner is logged in
- **THEN** the dashboard's current matches are stored as offers with their original job links, de-duplicated against earlier CSV imports and other sources

#### Scenario: Session expired
- **WHEN** the dashboard redirects to SimpleApply's login page or its job data answers "Unauthorized"
- **THEN** the source is marked "session expired", the owner is notified, and nothing is stored

#### Scenario: Never acts on SimpleApply
- **WHEN** the source runs
- **THEN** no control on the page is clicked (including "Simple Apply", "Applied", "not interested", "Unlock" and the Full Auto Apply switch), no form is filled and no request is sent by Job Radar other than loading the dashboard

### Requirement: Dover job details
When the SimpleApply source runs, for an offer whose job link is a Dover job (`jobs.dover.com`), the system SHALL read Dover's public job data and use its company name, company website and full description. The lookup SHALL be one GET per new job through the polite fetcher, with no cookies and outside the browser profile, and SHALL never contact SimpleApply. When it fails, the offer is stored with what the source gave.

#### Scenario: SimpleApply match hosted on Dover
- **WHEN** a SimpleApply match links to a Dover job of Contoso Staffing
- **THEN** the offer shows "Contoso Staffing", its website, and the full Dover description, which is what gets scored

#### Scenario: Dover unavailable
- **WHEN** Dover's job data does not answer
- **THEN** the offer is stored with SimpleApply's summary and "Unknown company", and the run does not fail

### Requirement: ATS boards from companies
Each run of the ATS source SHALL read the board of every company that has an ATS, a board slug and polling switched on, whether or not the company is a target. The owner SHALL be able to switch polling off per company. A failing board SHALL NOT stop the other companies.

#### Scenario: Target added with a board
- **WHEN** the owner adds Contoso with ATS Lever and slug "contoso", and the next ATS run starts
- **THEN** Contoso's Lever board is read and its new roles enter the pipeline

#### Scenario: Polling switched off
- **WHEN** the owner switches polling off for Fabrikam
- **THEN** the next runs skip Fabrikam and its existing offers stay

#### Scenario: One board fails
- **WHEN** Contoso's board returns 404 during a run that reads 20 boards
- **THEN** the other 19 are read and the run records Contoso's error

### Requirement: Board from a careers URL
When the owner enters a careers URL whose form names a known board (Greenhouse, Lever, Ashby, Workable), the system SHALL fill in the ATS and the slug. "Check board" SHALL make one public request and show the number of open roles or the error.

#### Scenario: Ashby careers page
- **WHEN** the owner enters "https://jobs.ashbyhq.com/contoso" as Contoso's careers page
- **THEN** the ATS becomes Ashby and the slug "contoso"

#### Scenario: Unknown careers page
- **WHEN** the owner enters "https://contoso.example/careers"
- **THEN** ATS and slug stay unset and the company shows "Not polled: no supported board"

### Requirement: Workable boards
The system SHALL read a Workable board only through Workable's documented public account endpoint, with job details, using no key and no login.

#### Scenario: Workable company
- **WHEN** Contoso has ATS Workable and slug "contoso"
- **THEN** its open roles are read from Workable's public account endpoint and normalized like other ATS offers

### Requirement: Board status per company
The system SHALL record, per company with a board, when the board was last read, how many open roles it listed and the last error, and SHALL show them on the company detail.

#### Scenario: Last read shown
- **WHEN** Contoso's board was read an hour ago and listed 4 roles
- **THEN** Contoso's detail shows "Board read 1 hour ago · 4 open roles"

### Requirement: One-time import of the companies file
On the first start after this change, the system SHALL import each entry of the profile's companies file as a company with its ATS, slug, website and polling switch, without making it a target. It SHALL then rename the file so it is not read again.

#### Scenario: Existing file
- **WHEN** the companies file lists 25 companies, two of them disabled, and Job Radar starts
- **THEN** 25 companies exist with their boards, two with polling off, none is a target, and the file is renamed

#### Scenario: Company already known from an offer
- **WHEN** an entry names a company that already exists from an offer
- **THEN** the existing company gets the ATS and slug, and no duplicate is created

### Requirement: Repost suggestions
The system SHALL suggest that two offers are the same role reposted when they are at the same company, their titles share most of their words, they were first seen within 30 days of each other, they come from different source ids, and de-duplication did not already join them. The offer detail SHALL show the suggestion with "Merge" and "Not the same", and "Not the same" SHALL be remembered.

#### Scenario: Repost with a new id
- **WHEN** Repostline's "Senior Frontend Engineer (React)" from a LinkedIn alert and "Senior Frontend Engineer" with another LinkedIn id arrive 20 days apart
- **THEN** each offer shows "Possible repost" of the other

#### Scenario: Not the same
- **WHEN** the owner chooses "Not the same"
- **THEN** the pair is not suggested again

#### Scenario: Different roles
- **WHEN** Repostline has "Senior Frontend Engineer" and "Data Engineer"
- **THEN** no repost is suggested

### Requirement: Repost merge
Merging SHALL keep the earlier offer, move the other offer's source links, notes, people and timeline to it, and hide the merged offer from every list and count. When both offers have an application, the system SHALL refuse to merge and say so.

#### Scenario: Merge
- **WHEN** the owner merges the later offer into the earlier one
- **THEN** the earlier offer lists both source links and the later offer no longer appears in the lists

#### Scenario: Both applied
- **WHEN** both offers have an application
- **THEN** Merge is refused with "Both have an application: keep them apart and link them through a conversation"

### Requirement: Import says whether the offer is being scored
After "Add from link", the message SHALL say the offer is being scored only when it was queued for scoring. An offer Job Radar already has and has already scored SHALL keep its score, and the message SHALL say "Already in Job Radar" without claiming it is being scored; the owner can rescore it from its page.

#### Scenario: Already scored offer imported again
- **WHEN** the owner pastes a link to an offer Job Radar already scored
- **THEN** the offer opens with "Already in Job Radar", and no scoring is queued

#### Scenario: Known offer never scored
- **WHEN** the owner pastes a link to a filtered offer that was never scored
- **THEN** it is brought back, queued for scoring, and the message says "Already in Job Radar; scoring it now"

#### Scenario: Scoring paused while importing
- **WHEN** the owner adds a new offer from a link while scoring is paused
- **THEN** the message says "Offer added; it will be scored when scoring resumes", not "scoring it now"

### Requirement: Leads from a pasted hiring post
The owner SHALL be able to paste the text of a hiring post (Offers → Add → "From a post"), optionally with the post's link. The system SHALL read the text with one model call and show an editable preview of the company and each role named in the post; a company name or role title not found word for word in the text SHALL be dropped. Nothing SHALL be saved until the owner confirms. The system SHALL NOT open the post link or make any request to LinkedIn.

#### Scenario: Invented title
- **WHEN** the model returns a role title that does not appear in the post
- **THEN** that role is not shown in the preview

#### Scenario: No request to LinkedIn
- **WHEN** the owner pastes a post with its linkedin.com link and saves
- **THEN** Job Radar makes no request to LinkedIn

### Requirement: Offers from a hiring post
A role saved as an offer from a hiring post SHALL be stored with source "Added by you", the post as its description and the post link as its source URL, and SHALL be queued for scoring without the pre-filter; an offer already known for the same company and title SHALL be reused. A role with an application link in the post MAY instead be imported through "Add from link".

#### Scenario: Post naming two roles
- **WHEN** the owner pastes "Contoso is hiring a Senior AI Engineer and a Product Designer, remote in Europe" and confirms both roles as offers
- **THEN** two offers at Contoso are stored, queued for scoring, each with the post as description

#### Scenario: Role already known
- **WHEN** the post names "Senior AI Engineer" at Contoso and Job Radar has that offer from an ATS board
- **THEN** the preview shows the role as known, and saving creates no duplicate

#### Scenario: Post with an application link
- **WHEN** the post contains a job board link for the role and the owner picks "Add from its link"
- **THEN** the role is imported through "Add from link" as any pasted link
