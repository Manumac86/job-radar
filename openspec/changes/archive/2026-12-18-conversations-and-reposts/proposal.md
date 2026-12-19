# Proposal

Ledger item: A-0051 (recruiter lens 4). It builds on `apply-with-context` (A-0050, contact types) and `company-people-outreach` (A-0060, people and the contact log), and completes the Metrics and weekly-plan rows that wait for it.

## Why

The funnel counts applications that reached a stage, so one recruiter call about four applications reads as four screenings. In November that turned one real conversation into four. The same role posted twice, under a new id or with a slightly different title, also counts twice and splits its history. The owner wants the funnel to count conversations with a human, and one opportunity per role.

## What Changes

- **Conversations with a human.** A call or meeting with a recruiter or hiring manager is its own record:
  - its date, its kind (recruiter call, hiring-manager call, technical conversation, other), an optional person from People and an optional note;
  - linked to one or more applications, usually of one company;
  - logged from the application drawer, where the other open applications at the same company are offered for linking.
  - The applications keep their own stages: logging a conversation does not move any card.
- **Metrics count conversations.** The Metrics page shows conversations per week with its trend, and the funnel by market becomes applied → reply → conversation. Four applications discussed in one call count as one conversation, and each of the four as an application that reached a conversation.
- **The weekly plan shows conversations** this week, without a target, as its design promised once this change exists.
- **Repost suggestions.** Ingestion already joins the same role when company and normalized title match within 14 days. On top of that, Job Radar suggests reposts it does not join by itself:
  - same company;
  - the same or a very similar title (most words shared);
  - first seen within 30 days of each other;
  - different source ids.
  - The offer detail shows "Possible repost of …" with **Merge** and **Not the same**.
  - Merging keeps the earlier offer, moves the other's source links, notes, people and timeline to it, and hides the merged one. If both have an application, the owner is told to keep both; nothing is lost.
  - **Not the same** keeps them apart and is remembered.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-pipeline`: new requirements "Conversations with a human" and "Conversations keep stages".
- `job-dashboard`: new requirement "Conversations in metrics"; the weekly plan gains a conversations row.
- `job-ingestion`: new requirements "Repost suggestions" and "Repost merge".

## Impact

- `packages/db`: `conversations`, `conversation_applications`, `repost_decisions` and an `offers.merged_into` column; queries for conversations, metrics, repost candidates and merging.
- `packages/core`: the title-similarity rule.
- `apps/web`: the conversation form in the drawer, the conversation list on the application, the Metrics figures and funnel, the weekly plan row, and the repost notice on the offer detail.
- No LLM calls and no network.
- Out of scope: reading conversations from calendars or mail; merging applications.
