# Proposal

Ledger item: A-0061. It depends on `target-companies` (A-0058) and `company-people-outreach` (A-0060), whose records it counts.

## Why

In November the owner sent 113 applications in about two weeks and got 72 with no reply. The coaching plan sets a different weekly rhythm: a few targeted applications, and much more direct contact. Job Radar shows totals for a period, but nothing about the week in progress or a target to measure it against. The owner wants metrics that help, not more text.

## What Changes

- **Weekly targets in the profile**, editable in Settings. The defaults come from the coaching plan:

  | Target | Default |
  |---|---|
  | New target companies | 15 |
  | Applications | 10 |
  | Recruiter contacts | 10 |
  | Decision-maker contacts | 10 |
  | Peer connections | 5 |
  | Follow-ups | 10 |
  | Posts | 2 |
  | Comments | 15 |

  A target of 0 hides its row.
- **"This week" panel: target vs done**, counted from real records for the current week (Monday to Sunday, local time):
  - new target companies: companies that became targets this week;
  - applications: applications sent this week, by their applied date, with how many had a contact (when A-0050 is in);
  - recruiter, decision-maker and peer contacts: distinct people of that kind with a first message logged this week;
  - follow-ups: follow-up entries logged this week;
  - posts and comments: counters the owner adjusts by hand;
  - conversations with a human: shown without a target once A-0051 exists.
- **Watch item.** When applications exceed one and a half times their target while recruiter, decision-maker and peer contacts are all zero, the panel says so plainly. Example: "18 applications, no outreach this week".
- **Previous weeks.** Done vs target for the last six weeks, one row per target, to show the trend.
- Placement: the panel is designed to sit in the Today queue and on the metrics page of the redesign (A-0057, mockups `today-plan.html` and `metrics.html`). This change defines what it counts. Until the redesign lands, it goes on the current dashboard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-profile`: new requirement "Weekly targets".
- `job-dashboard`: new requirements "Weekly plan", "Manual weekly counts", "Weekly plan watch item" and "Weekly plan history".

## Impact

- `packages/core`: a `weekly_plan` section in the preferences schema, and the week boundaries.
- `packages/db`:
  - a `weekly_manual_counts` table (week, posts, comments);
  - the weekly-plan query over companies, applications and the contact log.
- `apps/web`: the panel, the counters, the history and the Settings form.
- No LLM calls and no network.
- Out of scope:
  - reading posts or comments from LinkedIn;
  - conversation records themselves (A-0051).
