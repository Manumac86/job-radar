# Proposal

Ledger item: A-0058. It extends A-0048 (work eligibility) to companies.

## Why

Job Radar only knows a company through one of its offers. The owner's plan for the coming weeks is a targeted search: fewer applications, chosen companies, and direct contact with people there. That needs a list of target companies that is useful even while a company has no open role.

The November data showed the cost of guessing whether a company can hire from the owner's home country. Many "remote" roles were de facto limited to one country, and UK forms rejected on right to work. For a target company, the question "can it hire me from here, and how?" has to be recorded explicitly. When nobody has checked, it must say "to confirm", not a guess.

## What Changes

- **Target companies.** A company becomes a target when the owner gives it a status: researching, contacted, in process or parked. Target companies exist with or without offers.
- **Company fields:**
  - website, careers page and ATS (with its board slug);
  - HQ country and city;
  - sector, size and work mode;
  - fit (1–5) with the reason for it;
  - a free note.
- **Hiring from the home country:**
  - how the company hires there: local entity, Employer of Record, contractor or unknown;
  - "hires remotely from the home country": yes, no or to confirm;
  - visa sponsorship: yes, no or to confirm;
  - relocation support: yes, no or to confirm.
  - Work mode ("remote-first") is a separate field and never fills in "hires remotely from the home country".
  - Every one of these values can carry its evidence: a quote or a link.
- **Markets.** Each target company belongs to one market:
  - remote from the home country;
  - UK (sponsorship only);
  - Switzerland;
  - other.
  - The list shows the companies by market and by status, with counts. It holds the planned 60 companies or more.
- **Offers and companies.** Offers keep linking to their company by normalized name, as they do today. The owner can merge two companies. The merged name is kept as an alias, so future offers under either name land on the same company.
- **Status follows the pipeline forward.** When the owner marks an offer as applied at a target company whose status is researching or contacted, the company moves to "in process" and its history notes it. Nothing ever moves a company backwards automatically.
- **Quick entry.** The owner can add a company with a form, or paste several lines (a name, optionally with a website) to add many at once as "researching". Duplicates of existing companies are shown before anything is saved.
- **Switzerland as a right-to-work region** is already in the profile, from A-0048. This change only checks that it is there.

UI: the companies screens follow the information architecture of the separate redesign (A-0057, mockup `companies.html`) and the addendum's UI principles. This change defines behavior and data; it does not set the visual design.

## Capabilities

### New Capabilities

- `target-companies`: the target company list, its fields, markets, statuses, entry and merging.

### Modified Capabilities

- `application-pipeline`: new requirement "Target company follows the application".

## Impact

- `packages/db`: new columns on `companies`, a `company_aliases` table, a `company_events` history, and merge queries that move offers, people, research and aliases.
- `packages/core`: market and hiring-route enums, and paste parsing for quick entry.
- `apps/web`: the companies list and company detail, the merge flow, and a company link on the offer detail.
- No new network access, and no LLM calls.
- Out of scope:
  - ATS polling for target companies (A-0059);
  - people at companies and outreach (A-0060);
  - any automatic research of hiring routes. The owner fills them in, or copies them from company research with its source.
