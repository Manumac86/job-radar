# Design

## Context

- The dashboard (`apps/web/src/app/page.tsx`) shows totals over 7, 30 or 90 days. There are no weekly counts or targets. Metrics come from `packages/db/src/queries/dashboard.ts`.
- `target-companies` (A-0058) records status changes in `company_events`. `company-people-outreach` (A-0060) adds `people.kind` and `contact_log` with `occurred_on`.
- A-0050 adds `applications.contact_type`. A-0051 (conversations) has no change yet.
- The redesign (A-0057) shows a weekly plan in its `today-plan.html` and `metrics.html` mockups.

## Goals / Non-Goals

**Goals:**
- A plain answer to "how is this week going against the plan?", from records the owner already keeps.
- An early signal when the week drifts back to volume.

**Non-Goals:**
- Reading activity from LinkedIn.
- Changing targets automatically.

## Decisions

### D1. The week is Monday to Sunday in the Mac's local time

- The boundaries are computed in `packages/core`, from the local time zone of the process that serves the web.
- Dates in `contact_log` are calendar dates, so they compare directly. Timestamps such as `applications.createdAt` are converted to the local date first.
- Alternatives considered:
  - A rolling seven days. Rejected: a plan resets on a fixed day, and the coaching plan is weekly.
  - A configurable start day. Rejected for now; it can be added if the owner asks.

### D2. What each row counts

| Row | Source |
|---|---|
| New target companies | `company_events` where the status went from none to any status |
| Applications | applications by their applied date (`applied_at`), in local time; with contact = `contact_type` not null and not `none` |
| Recruiter, decision-maker and peer contacts | distinct `person_id` in `contact_log` with kind `first_message`, by `people.kind` |
| Follow-ups | `contact_log` entries with kind `follow_up` |
| Posts and comments | `weekly_manual_counts` |

- Applications count by `applied_at`, not by when the row was written: an application imported from a portal or found in the mail after the fact belongs to the week it was sent. "Mark as applied" sets both to the same moment.
- Alternatives considered:
  - Counting a person contacted again in a later week as a new contact. Accepted: "distinct" applies within each week only, since the plan is per week.
  - Counting application follow-up reminders as follow-ups. Rejected: a reminder is not an action, and only a logged follow-up is.

### D3. Targets live in preferences

- `weekly_plan: { companies, applications, recruiters, decision_makers, peers, follow_ups, posts, comments }` sits in `preferences.yaml`.
- It is edited by the Settings form, which keeps the file's formatting as today.
- Alternatives considered:
  - A database table. Rejected: every other owner choice lives in the profile, and it is backed up and edited the same way.

### D4. The watch item uses a fixed rule

- The rule is applications > 1.5 × target, while the three contact counts are zero.
- It is evaluated on the current week only.
- Alternatives considered:
  - A configurable ratio. Rejected for now: one clear rule is easier to trust, and it can become a setting later.

### D5. History uses today's targets

- The six previous weeks compare against the current targets. Past targets are not stored.
- Alternatives considered:
  - Storing a snapshot of the targets each week. Rejected for now: the targets rarely change. The trend of "done" is what matters, and it needs no snapshot.

### D6. Missing sources show plainly

- If A-0058 or A-0060 is not yet applied, the rows they feed show "Not tracked yet" instead of 0. As built, this change is stacked on both, so every row is counted; the counts type keeps the null for a missing source.
- Conversations show only when A-0051 exists.

## Risks / Trade-offs

- **The plan is only as good as the log.** If the owner does not log contacts, the plan shows zero. The panel makes logging a contact one click from the row, through A-0060's contact log.
