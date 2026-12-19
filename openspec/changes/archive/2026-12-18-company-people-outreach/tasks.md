## 1. Storage

- [x] 1.1 Write a migration that adds `people.kind`, `contact_log` and `outreach_drafts` (D1, D3, D5). Verified by a migration test.
- [x] 1.2 Add queries:
  - people per company, grouped by kind, with counts per company;
  - add, list and delete contact-log entries per person, company and offer.

  Verified by query tests on fictional people.

## 2. People

- [x] 2.1 Add the role-to-kind suggestion (D1). Verified by unit tests on decision-maker, recruiter and unclear roles.
- [x] 2.2 Add the paste parser with matching against known people (D2). Verified by unit tests for each separator, name-and-headline pairs, a known person and blank lines. A test also asserts that no network or model call is made.
- [x] 2.3 Add people per company, the counts in the companies list, and paste entry with its preview. Verified by a Playwright test on fictional people.

## 3. Contact log and follow-ups

- [x] 3.1 Add contact-log entry and display on person, company and offer. Verified by a Playwright test.
- [x] 3.2 Add the outreach follow-up check and its setting (D4). Verified by worker tests: no reply after N days, a reply before N days, an empty setting, and a single send per entry.

## 4. Outreach drafts

- [x] 4.1 Add the outreach prompt and its generation (D6, D7), with grounding through `groundFigures`, counted in the drafts cap. Verified by unit tests:
  - the prompt has no person field and no name;
  - lengths are capped;
  - an ungrounded figure becomes "[VERIFY: …]".
- [x] 4.2 Add outreach drafts on the company and on the offer, with audience, regenerate with an instruction, and "Copy for…" filling `[NAME]` locally. Verified by a Playwright test with a stubbed model.

## 5. Docs and gate

- [x] 5.1 Update the user docs on people, the contact log and outreach drafts, including what never leaves the Mac. Verified by review.
- [x] 5.2 Run `pnpm verify`. Verified when it passes.
