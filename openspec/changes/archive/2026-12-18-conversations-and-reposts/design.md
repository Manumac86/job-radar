# Design

## Context

- Applications have stages, interviews, next steps and a timeline (`application-pipeline`). A-0050 records the contact made before applying (`contact_type`). A-0060 adds people with a kind and a contact log of messages, which are not conversations.
- Metrics (`apps/web/src/app/metrics/page.tsx`, `replyMetrics` in `packages/db/src/queries/dashboard.ts`) counts applications and replies by contact, market and eligibility. Its funnel by market already says conversations will appear once recorded.
- Ingestion joins duplicates when source and external id match, or company and normalized title match within 14 days (`findRecentDuplicate`), adding an `offer_links` row.

## Goals / Non-Goals

**Goals:**
- One record per real conversation, so the funnel counts what happened.
- Catch reposts the 14-day exact-title rule misses, with the owner deciding.

**Non-Goals:**
- Merging applications, or moving stages from a conversation.
- Automatic repost merging.

## Decisions

### D1. `conversations` and `conversation_applications`

- `conversations(id, occurred_on, kind, person_id nullable, note, created_at)`; `conversation_applications(conversation_id, application_id)`, unique per pair, both cascading.
- The drawer's form defaults to the current application and lists the other open applications at the same company, unticked.
- Alternatives considered:
  - A stage or a timeline event per application. Rejected: that is exactly what counts one call four times.
  - Reusing A-0060's contact log. Rejected: a message is not a conversation, and the weekly plan and Metrics count them apart.

### D2. Metrics from links

- Conversations per period: distinct conversations with `occurred_on` in the period.
- Funnel by market: per market, applications in the period, those with a reply (as today) and those linked to at least one conversation.
- Alternatives considered:
  - Counting a conversation per application. Rejected: the November problem.

### D3. Repost similarity is word overlap

- Titles are compared after the ingestion title normalization, as sets of words without stop words and seniority-free noise kept: similarity is shared words over the words of the shorter title, at least 0.8, and the titles must share at least two words.
- Candidates: same company, `first_seen_at` within 30 days, no shared source link, neither merged, the pair not decided.
- Computed on read for one offer (its company's offers only), so no job is needed.
- Alternatives considered:
  - Edit distance on the whole title. Rejected: qualifiers in parentheses make short titles look far apart.
  - A model judging "same role". Rejected: no model is needed, and the owner decides anyway.

### D4. Merging hides, never deletes

- `offers.merged_into` points at the kept offer; merged offers are left out of every list, count and score queue.
- Links, notes (timeline events), people links and the application (when only the merged offer has one) move to the kept offer. When both have applications the merge is refused (D4 keeps applications whole).
- `repost_decisions(offer_a, offer_b, decision, at)` records "not the same" and merges.
- Alternatives considered:
  - Deleting the merged offer. Rejected: a wrong merge could not be traced, and ids in notifications would break.

## Risks / Trade-offs

- **Similar titles at one company can be different roles** (two teams hiring the same title). Mitigation: suggestions only; "Not the same" is remembered.
- **Hidden merged offers** must be left out of every query. Mitigation: the offers list, Today, navigation counts and metrics share the filter, and a test checks each.
