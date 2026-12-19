## MODIFIED Requirements

### Requirement: Configurable sources
The system SHALL support a registry of sources, each with a type, an enabled flag, a polling interval and source-specific settings. Supported types in this change: public ATS job boards (Greenhouse, Lever, Ashby, Workable) for the companies in Job Radar that have an ATS board and polling switched on, the Y Combinator startup jobs board (Work at a Startup), the Hacker News "Who is hiring" monthly thread, public remote-job feeds (RSS or JSON), job-alert emails read from a dedicated mailbox label, logged-in site adapters (see browser-sessions), and SimpleApply (CSV import and a logged-in adapter).

#### Scenario: Disable a source
- **WHEN** the owner disables a source in Settings
- **THEN** no further runs of that source happen and its existing offers remain visible

## ADDED Requirements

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
