# Design

## Context

- The "Mark as applied" dialog lives in `apps/web/src/app/offers/[id]/offer-actions.tsx`. It has a draft select and a CV select, the latter shown only when there is more than one CV option. "Confirm applied" calls `markApplied(offerId, draftId, cv)` in `actions.ts`, which calls `createApplication`.
- Applications are also created without a CV or contact by:
  - the worker, from mail ("Applied outside Job Radar");
  - the MyGreenhouse portal service;
  - imports with an applied date.
- The pipeline drawer is `apps/web/src/app/pipeline/application-sheet.tsx`. It already edits the CV sent and writes the timeline.
- `responsePatterns` builds its groupings from a list of dimensions.

## Goals / Non-Goals

**Goals:**
- The owner sees the recruiter's view at the moment they record an application, never blocked.
- Every application can end up with a CV and a contact, whichever way it was created.

**Non-Goals:**
- Any check before the owner sends on the third-party site. Job Radar never touches it.
- Making the worker ask for details. It cannot ask anyone, so its applications are marked instead.

## Decisions

### D1. One dialog, three parts

- The dialog shows, in order:
  1. The recruiter view, only when it applies.
  2. The draft and the CV sent. The CV select is always shown when variants exist, even if there is only the master CV, so the choice is explicit.
  3. The contact, as four radio options with no default. That makes it a real answer rather than a silent "none".
- "Confirm applied" is enabled when:
  - a CV is chosen, if variants exist;
  - a contact is chosen;
  - a reason is chosen, if the recruiter view is shown.
- The server action validates the same rules, so a stale form cannot skip them.
- Alternatives considered:
  - A separate confirmation step after a warning. Rejected: an extra click reads as a brake, which the owner ruled out.
  - Defaulting the contact to "none". Rejected, because the data would then not tell "none" from "did not answer".

### D2. When the recruiter view shows

- The view shows when either holds:
  - the score is below `scoring.apply_review_below` (default 65);
  - the eligibility (A-0048) is "not eligible" or "likely not eligible".
- It lists:
  - the eligibility status, with the first evidence quote;
  - up to three "What a recruiter will miss" items (A-0049), missing items first.
- Without A-0048 or A-0049 data, as with an older score, it shows only the score.
- The default of 65 comes from the handoff. It sits above the owner's "possible" threshold on purpose, because screenings came from the band just above it.

### D3. Storage

- New nullable columns on `applications`:
  - `contact_type`: none, recruiter, hiring_manager or referral;
  - `apply_reason`: referral, contact_inside or deliberate_bet; null when the question was not asked.
- `createApplication` accepts both.
- Changing `contact_type` from the drawer writes a timeline note, like the CV change does.
- Alternative considered: a separate contacts link per application. Rejected for now, because A-0051 (conversations) and A-0054 (outreach) will model people. This field records only the kind of contact.

### D4. Missing details

- `missingDetails(application, variantsExist)` is true when either holds:
  - `contact_type` is null;
  - variants exist and `cv_variant` is null.
- The pipeline card shows a small "Missing details" mark with a text label.
- The drawer shows both selects at the top, with one "Save" button.
- The pipeline accepts `?missing=1` to show only those applications.
- The dashboard query counts open applications (not in a closing stage) that are missing details.

### D5. Response patterns

- Two new dimensions:
  - "Contact", where null shows as "Unknown";
  - "Reason for applying", where null shows as "Not asked".

## Risks / Trade-offs

- [Older applications show "Missing details" all at once.] → Only open applications count on the dashboard. Filling them in is one step each. Closed ones are marked in the drawer only.
- [The owner may pick a contact out of habit.] → The four options are short, and the field can be changed later.

## Migration Plan

1. Run the additive migration. Existing applications get null `contact_type` and `apply_reason`.
2. Rollback: revert. The old code ignores the columns.
