## ADDED Requirements

### Requirement: Navigation
The navigation SHALL group the screens by what the owner is doing:
- **Today**, first and on its own;
- **Search**: Offers, Companies and People;
- **Process**: Pipeline, Interview prep and Metrics.

Sources and Settings SHALL sit at the foot of the rail. Notifications SHALL open from a bell in the top bar that shows the unread count. An entry SHALL appear only when the screen it opens exists.

Each entry MAY show one count of what needs the owner there:
- Today: items due;
- Offers: new offers to review;
- People: people due for contact;
- Pipeline: live applications;
- Interview prep: interviews in the next 7 days.

#### Scenario: Grouped rail
- **WHEN** the owner opens the app on a desktop window
- **THEN** the rail shows Today, then Search (Offers, People), then Process (Pipeline, Metrics), with Sources and Settings at its foot, and the bell in the top bar shows 3 unread

#### Scenario: Screen not built yet
- **WHEN** target companies do not exist yet in Job Radar
- **THEN** the rail has no Companies entry

#### Scenario: Phone
- **WHEN** the owner opens the rail on a phone and chooses Today
- **THEN** Today opens and the rail closes

### Requirement: Today
The home screen SHALL be Today: the work due today, grouped by activity. The activities SHALL be:
- offers to review: new, eligible or sponsorship available, scoring at or above the "possible" threshold, not snoozed;
- follow-ups due: next steps due today or overdue, and applications the follow-up rules flag;
- people due for contact, when people outreach exists;
- interviews in the next 7 days, each with its prep status when interview prep exists;
- items waiting on others, shown as a count only.

Today SHALL be laid out as the weekly plan (see the `weekly-plan` change, requirement "Weekly plan"): one row per weekly target with done against target, and next to it what is due today for that activity. Activities without a target (offers to review, interviews, waiting on others) SHALL follow the plan rows. When the weekly plan's watch item fires (requirement "Weekly plan watch item"), Today SHALL show that warning at the top. When the outreach rows (recruiters, decision-makers, peers) are further behind the week's pace than applications, Today SHALL list the outreach rows first.

Each row SHALL open the items it counts. Today SHALL have a "Start session" action that walks the due items in the order they are listed. When active engagements exist, the committed hours against the weekly capacity SHALL be shown on Today. Items due SHALL count only things the owner can act on now.

#### Scenario: Plan rows with what is due
- **GIVEN** the default weekly targets
- **WHEN** 4 follow-ups are done this week, one next step is due today, 3 offers are waiting for review and one interview is on Thursday
- **THEN** Today shows "Follow-ups 4 / 10" with the due next step beside it, "Offers to review 3" below the plan rows, and the interview with its date, and the Today entry in the rail shows 4 (the interview is listed but not counted as due)

#### Scenario: Outreach behind pace
- **GIVEN** targets of 10 applications and 10 recruiter contacts
- **WHEN** 9 applications and 2 recruiter contacts are done this week
- **THEN** Today lists the recruiter, decision-maker and peer rows before the applications row

#### Scenario: Watch item on Today
- **WHEN** the weekly plan's watch item fires (16 applications against a target of 10, no outreach)
- **THEN** Today shows "16 applications, no outreach this week" at the top

#### Scenario: Nothing due
- **WHEN** nothing is due and no interview is coming
- **THEN** Today says so in one line, shows what is waiting on others, and links to Offers

#### Scenario: First run
- **WHEN** no source has run yet
- **THEN** Today explains how to enable a source instead of showing empty rows

### Requirement: Keyboard triage
The offers list SHALL offer a triage view: the filtered offers on one side and the selected offer's decision card on the other. In the triage view and on the offer detail, these keys SHALL act on the selected offer:
- J and K: next and previous offer;
- S: shortlist, or unshortlist;
- D: dismiss, with number keys picking a reason;
- Z: snooze;
- A: mark as applied (opens the Mark as applied dialog);
- O: open the offer page;
- Enter: open the detail;
- /: focus the search;
- ?: list the keys.

The keys SHALL do nothing while focus is in a text field. Every action SHALL also be reachable without the keyboard. After an action that takes the offer out of the list, the next offer SHALL be selected. The triage view SHALL keep the list's filters, sort and search. On the offer detail, next and previous SHALL follow the list the offer was opened from. The list SHALL offer a "Skip to results" link and collapse its filters behind a "Filters (n)" control.

#### Scenario: Dismiss and move on
- **WHEN** the owner selects an offer in the triage view, presses D, then 1 for "salary too low" (numbers follow the reason list)
- **THEN** the offer is dismissed with that reason, it leaves the list, and the next offer is selected with its decision card shown

#### Scenario: Typing is not a shortcut
- **WHEN** the owner types "data" in the search field
- **THEN** no offer is dismissed and no shortcut runs

#### Scenario: Next from the detail
- **GIVEN** the owner opened the third offer of a list filtered to strong offers
- **WHEN** they press J on the detail
- **THEN** the fourth offer of that same list opens

#### Scenario: Keys help
- **WHEN** the owner presses ? in the triage view
- **THEN** a panel lists every key and its action, and Escape closes it

## MODIFIED Requirements

### Requirement: Metrics dashboard
The system SHALL provide one Metrics page, opened from the navigation, for a selectable period (7, 30 or 90 days, or all). It SHALL open on what gets a human to reply, each figure with its trend against the previous period of the same length:
- conversations per week;
- the reply rate of applications and of outreach;
- the share of applications sent with a contact;
- applications sent to offers not eligible, with their replies;
- the reply rate by contact type.

Below that it SHALL show:
- a funnel per market: applied, reply, conversation with a human;
- the reply rate by market and by eligibility;
- the score calibration report;
- one funnel from applied to each interview stage to offer, by source, merged with the response rate and median days to first reply;
- the weekly plan's target vs done for past weeks, when a plan exists;
- the star field of open offers.

Every response-pattern grouping SHALL stay reachable on this page, folded. Offers ingested per day by source SHALL be shown on Sources. A grouping with fewer than 15 applications SHALL say its figures are anecdotes, not patterns.

#### Scenario: Funnel by source
- **WHEN** the owner selects the last 30 days
- **THEN** the funnel and response rates are computed only from applications created in that window, per source

#### Scenario: Reply rate by contact type
- **WHEN** 4 applications were referrals with 3 replies, and 33 were cold with 3 replies
- **THEN** Metrics shows referral 75% and cold 9% at the top of the page

#### Scenario: Empty state
- **WHEN** no application exists yet
- **THEN** Metrics says what it will show after the first applications, instead of showing empty charts

#### Scenario: Star field of open offers
- **WHEN** the period holds scored offers that are new or shortlisted and have no application
- **THEN** each is drawn as a star placed by age and score, sized by its score class, the strongest named, shortlisted ones ringed, and each star opens its offer

#### Scenario: Over capacity
- **WHEN** active engagements commit 46 hours a week against a capacity of 40
- **THEN** the committed-hours bar, shown on Today, is full, says "6 h over the week", and the over-capacity warning is shown

#### Scenario: Ingestion on Sources
- **WHEN** the owner opens Sources
- **THEN** offers ingested per day by source are shown there, and not on Metrics or Today

### Requirement: Offer detail
The offer detail SHALL open on a header and a decision card.

The header SHALL show:
- title and company;
- rate, engagement type, remote policy, region, posted date and source.

The decision card SHALL show, in one row on a desktop window:
- eligibility, with the status and one quote from the offer;
- the score with must-haves met (for example "4/5") and the sub-scores;
- up to three items a recruiter will miss;
- one suggested next action, derived by fixed rules from the triage state, the application, the people known at the company and the eligibility.

The actions SHALL be grouped as:
- decide: Shortlist, Dismiss, Snooze;
- apply: Copy draft, Open offer page, Mark as applied;
- research, and hiding the company: inside Dismiss.

Below the card, every block of generated or long text SHALL be one summary line, folded by default, with its own control to open it:
- rationale and red flags ("Why 84");
- company research;
- drafts and screening answers;
- the description;
- score history;
- timeline.

The rationale summary SHALL be at most two lines, and an opened generated block SHALL show at most three bullets or two lines per section before a "more" control. The description SHALL be the offer's original text, with the must-haves the score found highlighted. Folded blocks SHALL remember whether the owner opened them, per block, on this device.

The screen SHALL still show every source link, drafts with versions, the linked application with stage, interviews and next step, the people on the offer and the Company card. Dismissing SHALL collect structured reasons as defined by the offer-feedback capability, and a dismissed offer SHALL show its reasons and note. Hiding a company SHALL say how many offers it hides and offer Undo.

#### Scenario: Open offer detail
- **WHEN** the owner opens an eligible offer scoring 84 with one missing must-have
- **THEN** the decision card shows "Eligible" with its quote, 84 with "4/5 must-haves", the missing requirement, and a next action; rationale, research, draft and description are each one folded line

#### Scenario: Next action with a known person
- **WHEN** the offer is shortlisted, has no application, and a decision-maker at the company is known and not yet contacted
- **THEN** the next action is to message that person, and Mark as applied stays available

#### Scenario: Open the draft
- **WHEN** the owner opens the folded draft
- **THEN** the draft, its versions, the screening answers and "Copy draft" are shown, and the block stays open the next time an offer is opened on this device

#### Scenario: Dismissed offer shows its reasons
- **WHEN** the owner opens an offer dismissed for "salary too low" with the note "max 45 €/h"
- **THEN** the detail screen shows "Dismissed: Salary too low — max 45 €/h" and a "Restore" action

#### Scenario: Company card with sources
- **WHEN** the owner opens an offer whose company was researched and opens the company block
- **THEN** it shows the facts, each with a link to its source, and "Researched 3 days ago · Refresh"

#### Scenario: Hide a company with Undo
- **WHEN** the owner dismisses an offer and chooses to hide its company, which has 4 open offers
- **THEN** a message says "4 offers from Litware hidden" with Undo, and Undo brings them back
