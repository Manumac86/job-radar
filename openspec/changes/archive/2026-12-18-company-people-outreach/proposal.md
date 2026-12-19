# Proposal

Ledger item: A-0060. It depends on `target-companies` (A-0058). It also covers A-0053 (outreach and referral drafts per application) if the owner agrees; see the open questions in the design.

## Why

The coaching plan replaces volume with direct contact. For each target company, the owner reaches the people who decide or recruit, and peers who can refer. Job Radar keeps people only on offers. It has no notion of who a person is to the search (a decision maker, a recruiter or a peer), and no record of when the owner wrote to whom. Outreach also cannot wait for an open role: most of the hidden market has no offer to attach a draft to.

## What Changes

- **A person's kind.** Each person can be a decision maker, a technical recruiter, a peer or other.
  - Decision makers are the CTO, VP or Head of Engineering, Engineering Manager and founders.
  - When the role text clearly names one of these, the kind is suggested. The owner confirms it.
- **People per company.** The company detail lists its people grouped by kind, with counts. The companies list shows the count per kind, so gaps are visible: for example, a target with no decision maker yet.
- **Adding people from pasted text.**
  - The owner pastes lines such as "Jane Roe — VP Engineering", or the name and headline lines copied from a profile page.
  - Job Radar parses them without any model, shows an editable preview with the suggested kinds, and saves them to the company.
  - People already known are matched, not duplicated.
  - There is no LinkedIn automation of any kind.
- **Contact log.**
  - The owner records each contact by hand: date, person, channel (LinkedIn, email, phone, event or other), kind (first message, follow-up or reply received) and an optional note.
  - The log shows on the person, the company and the offer, if one is linked.
  - It is the record the weekly plan (A-0061) counts.
- **Outreach follow-ups.** A first message or follow-up with no reply logged after a configurable number of days (default 5) raises the existing follow-up reminder for that person. Logging a reply stops it.
- **Outreach drafts, with or without an offer.**
  - For a company, the owner can ask for a draft for one audience: decision maker, recruiter, peer or referral request.
  - A draft can be attached to one of the company's offers, or to none.
  - Each draft has two lengths: a connection note of at most 300 characters, and a message of at most 120 words.
  - It is grounded in the CV, the profile, the company research profile and the offer when there is one, with the same no-fabrication rules as application drafts.
  - People's names never reach the model. The draft says `[NAME]`, and the copy button fills in the chosen person's first name locally.
  - Drafts only: Job Radar never sends, connects or messages.
- **Referral requests per application (A-0053).** On an offer, a referral request can be drafted for a person at its company, and a recruiter or hiring-manager message for the application. These are the same drafts with the offer attached.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contacts`: new requirements "Person kind", "People at a company", "People from pasted text", "Contact log" and "Outreach follow-ups".
- `application-drafts`: new requirements "Outreach drafts" and "Outreach drafts keep people out of the model".

## Impact

- `packages/db`:
  - a `kind` column on `people`;
  - a `contact_log` table;
  - an `outreach_drafts` table (company required; offer and person optional);
  - counts per kind.
- `packages/core`: the paste parser, the role-to-kind suggestion, outreach draft generation and grounding (reusing `groundFigures`), and the follow-up rule.
- `apps/worker`: the outreach follow-up check joins the existing follow-up reminders.
- `apps/web`: people per company, paste entry, the contact log and outreach drafts on company and offer. Placement follows the A-0057 redesign.
- LLM use: one drafting call per outreach draft, within the existing daily drafts cap.
- Out of scope:
  - conversations as their own record (A-0051);
  - any LinkedIn search, scraping or messaging;
  - importing contacts from email.
