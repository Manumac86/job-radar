# job-dashboard Specification

## Purpose
Shows offers, scores, sources and pipeline metrics in a local web UI so the owner can triage and act on matches.

## Requirements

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

### Requirement: Offers list
The system SHALL provide an offers list with sorting and filtering by score, score class, source, triage state, engagement type, remote policy, rate range, posted date and free-text search, showing title, company, score, rate, source, posted date, status and pipeline stage per row. The status SHALL be "Applied" for offers that have an application and the triage state for the others; the pipeline column SHALL show the application's current stage and stay empty for offers without an application. Each status SHALL be shown as a badge with its text label, in light and dark mode: live states (applied, shortlisted, new) each in their own color, spent states (dismissed, filtered, archived) quiet and told apart by their mark. A "Show applied" switch, off by default, SHALL control whether offers with an application are listed; when it is off they SHALL be left out of the rows, the total and the pagination. On narrow screens each offer SHALL be shown as a two-line entry instead of a clipped table.

#### Scenario: Filter strong contract offers
- **WHEN** the owner filters score class "strong" and engagement "contract"
- **THEN** only matching offers are listed, sorted by score descending by default

#### Scenario: Applied offers hidden by default
- **WHEN** the owner opens the offers list and one matching offer has an application in "technical interview"
- **THEN** that offer is not listed and is not counted in the total

#### Scenario: Status badges by color
- **WHEN** the list shows a new offer, a shortlisted offer and a dismissed offer
- **THEN** each status appears as a badge with its label; new and shortlisted differ in color, and dismissed is struck through in a quiet tone

#### Scenario: Show applied offers with their stage
- **WHEN** the owner turns on "Show applied"
- **THEN** the applied offer is listed with status "Applied" and pipeline "Technical interview", and the other offers show their triage state, such as "New" or "Shortlisted", with an empty pipeline

#### Scenario: Narrow screen
- **WHEN** the owner opens the offers list on a phone-width window
- **THEN** each offer shows its score, title, company, rate and status as a two-line entry, with nothing cut off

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

### Requirement: Pipeline board
The system SHALL provide a board view of applications grouped by stage, where moving a card changes its stage. The board SHALL use the full width of the work area with its own horizontal scroll, fill the window height with each column scrolling vertically on its own, and offer a search that keeps only the cards whose company, role or next step match, ignoring case and accents. On a touch screen, a card SHALL be picked up only by pressing and holding it; a swipe that starts on a card SHALL scroll the board or the column, and a tap SHALL open the card. While a card is being moved, with the mouse or by touch, it SHALL be drawn above every column until it is dropped.

#### Scenario: Card visible while moving
- **WHEN** the owner drags a card over another column
- **THEN** the card stays visible above that column until it is dropped, and Escape cancels the move

#### Scenario: Drag to final interview
- **WHEN** the owner drags a card to "final interview"
- **THEN** the stage changes and the timeline records it

#### Scenario: Search the pipeline
- **WHEN** the owner types "proseware" in the pipeline search
- **THEN** only Proseware's card stays on the board, the count shows "1 of N applications", and Escape brings every card back

#### Scenario: Long column
- **WHEN** a stage holds more cards than fit in the window
- **THEN** that column scrolls on its own while the board and the other columns stay in place

#### Scenario: Swipe across the board on a phone
- **WHEN** the owner swipes sideways starting on a card, on a touch screen
- **THEN** the board scrolls to the next column and no card moves

#### Scenario: Press and hold to move a card
- **WHEN** the owner presses and holds a card on a touch screen and drops it on another column
- **THEN** the stage changes and the timeline records it

### Requirement: Sources and runs view
The system SHALL show each source with enabled state, session status for logged-in sources, last run result and the run log.

#### Scenario: Failing source
- **WHEN** a source's last run failed
- **THEN** it shows the error message and a "Run now" action

### Requirement: Score as magnitude
The system SHALL show every offer score as a dot sized by its score class on one fixed ramp (strong largest, then possible, then weak, and a dashed dot when not scored) next to the number, the same in the offers list, offer detail, pipeline cards and dashboard. Score class SHALL never be told by hue alone.

#### Scenario: Same ramp everywhere
- **WHEN** an offer scores 84 and appears in the list, its detail and a pipeline card
- **THEN** it shows the same large dot with 84 in all three places

### Requirement: Phone-width layout
At 390 px wide, no screen SHALL scroll sideways as a page. Wide content SHALL either fit or scroll inside its own area, as the pipeline board and the offers filter row do. On narrow screens, the People page SHALL show each person as a stacked entry with its contacts, offers and actions reachable without sideways scrolling. Settings SHALL work at that width without being laid out specially for it. On narrow screens, where the sidebar opens over the page, choosing a page in it SHALL close it.

#### Scenario: Sidebar on a phone
- **WHEN** the owner opens the sidebar on a phone and chooses Pipeline
- **THEN** the pipeline opens and the sidebar closes

#### Scenario: Dashboard on a phone
- **WHEN** the owner opens the dashboard 390 px wide
- **THEN** the page is no wider than the screen, and the figures, the star chart and the tables fit or scroll inside their own cards

#### Scenario: People on a phone
- **WHEN** the owner opens People 390 px wide
- **THEN** each person is one stacked entry, and the edit and merge buttons can be pressed without scrolling sideways

#### Scenario: Long preference tags
- **WHEN** a target role longer than the screen is shown in the Preferences form 390 px wide
- **THEN** the tag wraps within the form and the page does not scroll sideways

### Requirement: Back to the offers list
The offer detail SHALL show a "Back to offers" link. When the offer was opened from the offers list, the link SHALL return to that list with the same filters, search, sort and page; otherwise it SHALL return to the offers list as it opens by default.

#### Scenario: Back with filters
- **GIVEN** the owner filtered the offers list to strong contract offers
- **WHEN** they open an offer and press "Back to offers"
- **THEN** the list shows strong contract offers again

#### Scenario: Opened from elsewhere
- **WHEN** the owner opens an offer from the dashboard and presses "Back to offers"
- **THEN** the offers list opens with its default filters

### Requirement: App icon in the browser
The web UI SHALL have its own icon: the radar mark from the visual system, in chalk on the night-sky tile with its one vermilion object, so it reads on light and dark browser tabs. Every page SHALL link a favicon, larger icons and a web app manifest. The web app SHALL serve each of them itself, from the same address as the pages. Loading them SHALL make no request to another host, and the app SHALL register no service worker.

#### Scenario: Browser tab
- **WHEN** the owner opens any Job Radar page in a browser
- **THEN** the tab shows the Job Radar icon, and no request for an icon or the manifest fails

#### Scenario: Dark browser theme
- **WHEN** the browser uses a dark theme
- **THEN** the tab icon reads as clearly as in a light theme, because it carries its own night-sky tile

#### Scenario: Nothing leaves the machine
- **WHEN** a page and every icon and manifest it links are loaded
- **THEN** no request goes to another host, and no service worker is registered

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

### Requirement: Weekly plan
The system SHALL show, for the current week (Monday to Sunday, local time), each weekly target with a target above 0 next to what was done, counted from records: companies that became targets, applications by the day they were sent (their applied date), distinct recruiters, decision makers and peers with a first message logged, follow-ups logged, and the manual post and comment counts.

#### Scenario: Midweek
- **WHEN** this week 4 companies became targets, 3 applications were sent and first messages were logged to 2 recruiters and 1 decision maker
- **THEN** the plan shows 4/15 companies, 3/10 applications, 2/10 recruiters and 1/10 decision makers

#### Scenario: Two messages to one person
- **WHEN** a first message and a follow-up to the same recruiter were logged this week
- **THEN** recruiter contacts counts 1 and follow-ups counts 1

#### Scenario: Hidden target
- **WHEN** the posts target is 0
- **THEN** the plan shows no posts row

### Requirement: Manual weekly counts
The owner SHALL be able to raise or lower the current week's post and comment counts by hand, and the counts SHALL never go below zero.

#### Scenario: Comment added
- **WHEN** the owner adds one comment
- **THEN** this week's comments count rises by one and stays after a reload

### Requirement: Weekly plan watch item
When this week's applications exceed one and a half times their target and the recruiter, decision-maker and peer contact counts are all zero, the plan SHALL show a warning with the application count.

#### Scenario: Volume without outreach
- **WHEN** the applications target is 10, 16 applications were sent this week and no first messages were logged
- **THEN** the plan shows "16 applications, no outreach this week"

#### Scenario: Outreach started
- **WHEN** 16 applications were sent and one first message to a peer was logged
- **THEN** no warning is shown

### Requirement: Weekly plan history
The system SHALL show done against target for each of the six previous weeks, per target, using the targets in force now.

#### Scenario: Six weeks back
- **WHEN** the owner opens the weekly plan history
- **THEN** each target shows six weekly values with the target for comparison

### Requirement: Conversations in metrics
The Metrics page SHALL show conversations with a human per week for the selected period, with its trend against the previous period, and the funnel by market SHALL count, per market, the applications that got a reply and the applications that reached a conversation. One conversation linked to several applications SHALL count once as a conversation and once for each of its applications in the funnel. The weekly plan SHALL show this week's conversations, without a target.

#### Scenario: One call, four applications
- **WHEN** one recruiter call is linked to four applications in Spain within the period
- **THEN** conversations count 1, and the Spain row of the funnel shows 4 applications that reached a conversation

#### Scenario: Weekly plan
- **WHEN** two conversations were logged this week
- **THEN** the weekly plan shows "Conversations 2" with no target

### Requirement: Eligibility on the offer detail
The offer detail SHALL show an "Eligibility" line with the offer's status (eligible, sponsorship available, likely not eligible, not eligible) and the quotes from the offer that support it. An offer scored before eligibility existed SHALL show "Eligibility not checked yet".

#### Scenario: Not eligible offer
- **WHEN** the owner opens an offer capped for "UK right to work required"
- **THEN** the Eligibility line says "Not eligible" and quotes the offer's sentence about the right to work

#### Scenario: Sponsorship available
- **WHEN** the owner opens an offer whose eligibility is "sponsorship available"
- **THEN** the Eligibility line says "Sponsorship available" and quotes the sentence about sponsorship or relocation

### Requirement: Eligibility in the offers list
The offers list SHALL filter by eligibility status. A "Show not eligible" switch, off by default, SHALL control whether offers that are not eligible or likely not eligible are listed; when it is off they SHALL be left out of the rows, the total and the pagination. Offers without an eligibility status SHALL always be listed.

#### Scenario: Not eligible hidden by default
- **WHEN** the owner opens the offers list and one matching offer is "not eligible"
- **THEN** that offer is not listed and is not counted in the total

#### Scenario: Show not eligible
- **WHEN** the owner turns on "Show not eligible"
- **THEN** that offer is listed with its eligibility shown in the row

#### Scenario: Filter sponsorship offers
- **WHEN** the owner filters eligibility "sponsorship available"
- **THEN** only offers with that status are listed

### Requirement: What a recruiter will miss
The offer detail SHALL show a "What a recruiter will miss" section listing the missing and partly met critical requirements, each with its status and evidence, followed by the CV variant gaps, without repeating an item. It SHALL also list every critical requirement with its status. An offer scored before this change SHALL show "Not checked yet".

#### Scenario: Gaps combined
- **WHEN** an offer has one missing must-have and the recommended CV variant has two gaps, one of them the same must-have
- **THEN** the section lists the missing must-have once and the other gap once

#### Scenario: Nothing missing
- **WHEN** every critical requirement is met and there are no variant gaps
- **THEN** the section says nothing obvious is missing

### Requirement: Missing details count
The dashboard SHALL show how many open applications are missing their CV sent or contact, linking to the pipeline filtered to them. It SHALL show nothing when there are none.

#### Scenario: Some missing
- **WHEN** three open applications have no contact recorded
- **THEN** the dashboard shows "3 applications missing details" linking to them

### Requirement: Decision card misses match the Why section
The decision card's "What they will miss" SHALL list, up to three, the same items as "What a recruiter will miss" in the Why section, in the same order: missing must-haves, then partly met must-haves, then gaps of the recommended CV variant that do not repeat a listed must-have. A variant gap SHALL be marked "not in the recommended CV". The card SHALL say "Nothing obvious" only when both lists are empty.

#### Scenario: Must-haves met, variant gap
- **WHEN** an offer meets its only must-have and its recommended CV lacks Kubernetes
- **THEN** the decision card lists "Kubernetes" marked "not in the recommended CV", not "Nothing obvious"

#### Scenario: Gap already listed as a must-have
- **WHEN** "Kubernetes in production" is a missing must-have and the variant gap is "Kubernetes"
- **THEN** the card lists "Kubernetes in production" once

### Requirement: Offers per page
The offers list SHALL show 10 offers a page by default and SHALL let the owner choose 10, 25 or 50 under the table. The table box SHALL keep its height whatever the size; rows that do not fit SHALL scroll inside it and the page itself SHALL not scroll. The choice SHALL be remembered on this device across paging, filters, sorting and reloads, choosing a size SHALL go back to page 1, and the triage view SHALL page with the same size.

#### Scenario: Twenty-five a page
- **WHEN** the owner on page 2 chooses 25 offers per page
- **THEN** page 1 shows 25 offers in a box of the same height, scrolling inside it, and the pager counts pages of 25

#### Scenario: Remembered on this device
- **WHEN** the owner chose 25 and reloads, filters or sorts the list
- **THEN** the list still shows 25 offers a page

#### Scenario: Triage with a long page
- **WHEN** the triage list is taller than the window and the owner moves through it with J and K
- **THEN** the selected offer is scrolled into view and its decision card stays beside it in view; a card taller than the window scrolls inside its own column, opens at its top for each offer, and its heading is never pushed off screen at the end of the list

### Requirement: A failed rescore is shown next to the score it keeps
When the latest scoring of an offer that already has a score failed, the offer page SHALL keep showing that earlier score, and the Why block and the decision card's "How a recruiter sees it" SHALL say that the last rescore failed, with its error and the date of the score shown. Rescore SHALL stay available. When a new score lands, the note SHALL go. An offer that never had a score SHALL keep saying "Scoring failed" with its error instead.

#### Scenario: Rescore fails on a scored offer
- **WHEN** an offer scored 52 is rescored and the model's answer does not match the score format
- **THEN** the decision card and the Why block still show 52 and say "The last rescore failed: the model's answer did not match the score format. This is the score from <date of the 52>."

#### Scenario: Trying again
- **WHEN** the owner clicks Rescore on that offer and the new score lands
- **THEN** the page shows the new score and no longer says the last rescore failed

#### Scenario: Never scored
- **WHEN** the only scoring of an offer failed
- **THEN** the page says "Scoring failed: <error>" where the score would be, as before
