# Proposal

Ledger item: A-0057.

## Why

Job Radar was built to discover offers and apply to them. The owner's search is now a targeted one: fewer applications, more outreach to people at a short list of target companies, a weekly plan of target vs done, and interview preparation. The UI does not support that way of working, and it costs the owner time in every session.

An Impeccable critique of the current UI scored 23/40 ("acceptable, significant improvements needed"). Its three blocking findings:

- **The offer detail has no verdict.** To learn three things (can I take it, is it worth it, what is missing), the owner reads about ten blocks of generated text: rationale, sub-scores, eligibility, gaps, recommended CV, red flags, metadata, draft, screening answers and research. The owner says they get lost in it.
- **Triage is slow.** Every decision means opening the offer, reading, acting and going back. There are no keys, no next or previous, and no row actions. It takes 27 Tab stops to reach the first row.
- **No screen says what to do today.** The home shows how the radar is doing (offers ingested per source, a star chart), not how the search is doing. Follow-ups, outreach and interviews are spread over four screens.

The critique estimates 15 to 30 minutes lost per session. See `mockups/` and design.md.

## What Changes

- **New navigation**, in two groups:
  - Search: Today, Offers, Companies, People.
  - Process: Pipeline, Interview prep, Metrics.

  Sources and Settings move to the foot of the rail, and Notifications to a bell in the top bar. Each entry appears only when its capability exists (Companies and Interview prep come with later changes).
- **Today replaces the dashboard as the home.** It is the week's plan, each activity with its target vs done and the items due today:
  - offers to review;
  - follow-ups due;
  - people to contact;
  - interviews this week and their prep status;
  - what is waiting on others.

  Today is laid out as the weekly plan from day one (structure B, chosen by the owner): each target with done against target, and what is due today beside it. It shows the weekly plan's watch item when it fires, and lists outreach first when outreach is further behind its pace than applications. The plan itself (targets, counts, watch item) comes from the `weekly-plan` change (A-0061); Today's group lands after it.
- **A decision card on the offer detail.** Under the title, in one line of sight:
  - eligibility, with its quote;
  - the recruiter-lens score and must-haves met;
  - up to three items a recruiter will miss;
  - the suggested next action.

  Generated text (rationale, research, draft, screening answers) is one summary line each, folded by default, and capped at three bullets when opened. The offer text is the original, with its must-haves highlighted. Facts that decide (rate, type, remote, region, posted) move into the header.
- **Keyboard triage.** The offers list gains a triage view: the list on the left and the decision card on the right. Keys: J/K next and previous, S shortlist, D dismiss (number keys pick the reason), Z snooze, A mark as applied, O open the offer page, Enter open, ? help, / search. Snooze is a new triage action: the offer comes back on a chosen day.
- **One Metrics page**, centred on what gets a human to reply:
  - reply rate by contact type, market and eligibility, each with its trend;
  - one funnel per market, counted to conversations with a human;
  - score calibration;

  Every existing response-pattern grouping stays reachable, folded. Offers ingested per day move to Sources, and the star field moves to Metrics.
- **The offer detail and the application drawer are de-cluttered**:
  - Hide company leaves the button row and stays only inside Dismiss, with an Undo;
  - the drawer opens on Stage, Next step and the last notes;
  - the interview and engagement forms open on demand.
- **Visual direction**: a new visual system based on the owner's manumartinez.dev theme (black stage, Switzer and Inter Display, one blue for action and live state, pill buttons), adapted for a dense daily tool with a light variant and AA contrast. It replaces Star Atlas. The owner chose direction A, Pass (`mockups/em/a-*.png`): every entity card shares the same four field slots. Inter and Inter Display are the committed fonts; Switzer loads from a git-ignored local folder when present (design.md D7).

Out of scope here, each its own change, proposed in parallel from the two handoffs (see design.md, D9):

- `target-companies` (A-0058) and `ats-target-companies` (A-0059);
- `company-people-outreach`;
- `weekly-plan`;
- `interview-story-bank` and `pay-and-quick-reply`;
- conversations and reposts (A-0051).

The redesign leaves a place in the navigation and in Today for each of them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-dashboard`:
  - modified requirements "Metrics dashboard" (it becomes the Metrics page) and "Offer detail" (decision card and folded generated text);
  - new requirements "Navigation", "Today" and "Keyboard triage".
- `application-pipeline`:
  - modified requirements "Interviews and next steps" (upcoming interviews on Today; the drawer order and forms on demand) and "Engagement details" (the capacity warning on Today);
  - new requirement "Snooze an offer".

## Impact

- `apps/web`:
  - `app-sidebar.tsx` and the layout (navigation groups, bell);
  - `app/page.tsx` becomes Today;
  - a new `app/metrics` page that takes the dashboard's charts and the response patterns;
  - `app/offers` (triage view, keys, row actions);
  - `app/offers/[id]` (decision card, folded sections, button row);
  - `app/pipeline/application-sheet.tsx`;
  - `app/sources` (the ingest chart).
- `packages/db`:
  - snooze (a wake-up date on the offer; the triage state does not change);
  - queries for the Today queue.

  No other schema change.
- `apps/worker`: wakes snoozed offers. No LLM call is added.
- Tests: Playwright specs that select by role, label or test id on the dashboard, offers, offer detail and drawer are updated with each group.
- Depends on A-0048 and A-0049 (eligibility and recruiter lens, merged), and on A-0050 (apply gate) for the Mark as applied dialog the triage view opens. Implement after A-0050.
