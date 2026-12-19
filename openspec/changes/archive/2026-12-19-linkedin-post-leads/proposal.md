# Proposal

Ledger item: A-0064.

## Why

Many hiring signals never become a job listing. A founder or a hiring manager writes a "we are hiring" post on LinkedIn, and the owner sees it while scrolling. Today the owner has two options: find a listing to paste into "Add from link", or add the company by hand and lose the post. Job Radar should take the post as it is.

## What Changes

- **"From a post" tab in Offers → Add.**
  - The owner pastes the text of a hiring post, and may add its link.
  - The link is stored for reference only. Job Radar never opens it and never searches LinkedIn.
- **One model call reads the post.**
  - It returns the company and each role the post names, with:
    - title;
    - location or remote terms, when stated;
    - any application link that appears in the text.
  - A company name or a role title that does not appear in the post word for word is dropped.
- **Editable preview before anything is saved.**
  - **Company line:** the company is matched with known companies, for example "Contoso: in Job Radar" or "Contoso: new".
  - **One line per role, with a choice:**
    - "Add as offer": the default for a role with a title;
    - "Add from its link": when the post has an application link, it runs the existing link import;
    - "Skip".
  - **"Add the company as a target":** checked by default, and always on when no role is added. It makes the company a researching target, as when adding companies by paste.
- **What saving does.**
  - **An offer from a post:**
    - its source is "Added by you", with the post as its description and the post link as its source URL;
    - it is queued for scoring without the pre-filter, like a manual import;
    - an offer already known for that company and title is reused, not duplicated.
  - **A company lead:** the company's history shows "Hiring post" with the post text and the date.
- No change to how LinkedIn job links are imported today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `job-ingestion`: new requirements "Leads from a pasted hiring post" and "Offers from a hiring post".
- `target-companies`: new requirement "Company lead from a hiring post".

## Impact

- `packages/sources`: the post extraction prompt, its schema and the quote guard.
- `apps/worker`:
  - preview and save endpoints, reusing the offer import, the duplicate check and the target-company upsert;
  - a "hiring post" entry in the company history.
- `apps/web`: the new tab with its preview.
- One model call per preview, counted in the daily budget, with tools disabled.
- Out of scope:
  - reading LinkedIn in any way;
  - adding the post's author as a person (People → paste already does it);
  - posts with roles at more than one company. The preview shows the first company and says so.
