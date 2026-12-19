# Proposal

Ledger item: A-0050.

## Why

Job Radar cannot learn from most applications, because they do not record what went out or how. In the owner's data, most applications have no "CV sent" recorded, so it is impossible to say which CV variant works. Nothing records whether a person was contacted, so a referral and a cold application look the same.

Recording an application is also the moment when the recruiter's view is most useful. That view includes the eligibility from A-0048 and "What a recruiter will miss" from A-0049. Today the "Mark as applied" dialog shows none of it.

The owner was clear that this is not a brake: they can always apply. The goal is to apply better and to learn from every application.

## What Changes

- **Recruiter view when marking as applied**: when the offer's score is below a configurable level (default 65), or its eligibility is "not eligible" or "likely not eligible", the dialog shows a short note. The note gives the eligibility and the top items a recruiter will miss, then asks "Why apply anyway?", with three answers: referral, contact inside, deliberate bet. The answer is recorded. Nothing is ever blocked.
- **CV sent is required**: when CV variants exist, "Mark as applied" requires a CV sent, with the existing pre-selection (the sent draft's variant, else the recommended one).
- **Contact is required**: "Mark as applied" requires a contact choice: none, recruiter contacted, hiring manager contacted, or referral. It can be changed later from the application, and the timeline notes the change.
- **Applications missing details**: applications created without these fields show "Missing details" on the pipeline card and in the application drawer, where they can be filled in one step. That covers applications recorded from mail, the MyGreenhouse portal, imports, and those created before this change. The dashboard shows how many there are.
- **New groupings**: "What gets responses" groups applications by contact type and by the reason for applying.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `application-pipeline`:
  - modified requirement "CV sent with an application";
  - new requirements "Contact on an application", "Recruiter view when marking as applied", "Applications missing details" and "Response patterns by contact".
- `candidate-profile`: new requirement "Apply review level".
- `job-dashboard`: new requirement "Missing details count".

## Impact

- `packages/db`:
  - new columns on `applications`: `contact_type` and `apply_reason`;
  - queries for applications missing details;
  - new response-pattern dimensions.
- `apps/web`: the "Mark as applied" dialog, the pipeline card and drawer, the dashboard, "What gets responses".
- `packages/core`: a new `scoring.apply_review_below` preference.
- It reads A-0048's eligibility and A-0049's critical requirements when present. Without them, the note uses only the score.
- Out of scope:
  - automating any step on the application site;
  - outreach drafts (A-0054);
  - conversations as their own record (A-0051).
