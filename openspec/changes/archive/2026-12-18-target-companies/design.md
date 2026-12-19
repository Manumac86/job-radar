# Design

## Context

- `companies` (`packages/db/src/schema.ts`) has id, name, normalizedName (unique), website, meta and createdAt. Offers carry `companyId` (nullable) and `companyName`.
- Ingest upserts the company by `normalizeCompany()` (`packages/core/src/offers/normalize.ts`). A company comes into being only through an offer or a person.
- `company_research` is keyed by companyId. `people.companyId` is an optional FK.
- `RIGHT_TO_WORK_CHOICES` (`packages/core/src/scoring/places.ts`) already includes Switzerland. Offer markets are home, uk, us_canada, rest_of_europe, worldwide, other and unknown; Switzerland falls in rest_of_europe.
- The redesign (A-0057) has a `companies.html` mockup with market tabs, a hiring route and people counts. That item owns the visual design.

## Goals / Non-Goals

**Goals:**
- A target list that can hold 60 or more companies, split by market, quick to fill.
- Hiring facts that are explicit, with evidence, and never guessed.
- One company record per real company, whatever name the offers use.

**Non-Goals:**
- Polling ATS boards for these companies (A-0059).
- People and outreach (A-0060).
- Filling hiring facts automatically.

## Decisions

### D1. Extend `companies` instead of a new table

- A target company is a `companies` row with a non-null `target_status`.
- New columns:
  - `target_status`;
  - `market`;
  - `careers_url`, `ats`, `ats_slug`;
  - `hq_country`, `hq_city`;
  - `sector`, `size`, `work_mode`;
  - `fit` and `fit_reason`;
  - `hiring_route`;
  - `remote_from_home`, `sponsorship`, `relocation`;
  - `hiring_evidence` (JSON, keyed by field);
  - `note`, `updated_at`.
- Offers, people and research already point at `companies`, so a target sees them with no extra links.
- Alternatives considered:
  - A separate `target_companies` table linked to `companies`. Rejected: two records per company, and every query would join both.
  - Keeping targets in a YAML file like `companies.yaml`. Rejected: the list needs statuses, history and merging, which belong in the database. The owner also asked to edit things from the app.

### D2. Unset means "to confirm"

- The tri-state values (`remote_from_home`, `sponsorship`, `relocation`) are stored as `yes`, `no` or null.
- `hiring_route` is stored as one of its four values, or null.
- The UI shows null as "to confirm". No code path derives these values from work mode, offers or a model.
- Alternatives considered:
  - Storing an explicit "unknown". Rejected: null already means that, and a third spelling invites guesses.
  - Inferring "remote from home" from the eligibility of the company's offers. Rejected, because the addendum asks never to guess. The company detail still shows its offers' eligibility next to the field, as a hint only.

### D3. One market per company, chosen by the owner

- The values are `remote_home`, `uk`, `switzerland` and `other`. The "home" label comes from `owner.base_location`.
- The UK market shows a warning when sponsorship is "no", because that market is "sponsorship only".
- Offer markets are not changed.
- Alternatives considered:
  - Several markets per company. Rejected for now: the owner plans by market, and one market keeps the counts adding up to the 60.
  - Deriving the market from the HQ country. Rejected: a UK company can be a "remote from home" target.

### D4. Fit is the owner's judgment, from 1 to 5

- `fit` is an integer from 1 to 5, with a free-text reason.
- Offer scores stay separate.
- Alternatives considered:
  - A model-computed 0–100 fit from company research. Rejected for this change: it spends the LLM budget on 60 companies, and the owner's reason is the useful part. A suggestion from research can come later.

### D5. Aliases and merging

- A new `company_aliases(normalized_name unique, company_id)` table.
- Ingest's company upsert looks up aliases before creating a company.
- Merge runs in one transaction. It moves offers, people, research, history and aliases to the kept company. Each offer's `companyName` stays as received. It adds the merged name as an alias, fills empty fields of the kept company from the merged one, and deletes the merged row.
- Alternatives considered:
  - Rewriting the offers' `companyName`. Rejected: it loses what the source actually said.

### D6. Status moves forward with applications

- `createApplication` checks the offer's company.
- If the status is researching or contacted, it becomes in process. The change is written to the company's history, in the same transaction.
- The order is researching → contacted → in process. Parked is outside that order and never changes automatically.

### D7. Paste entry

- Each pasted line is parsed as a name, optionally followed by a URL, separated by a tab, a comma, " - " or whitespace before `http`.
- The preview matches each name against companies and aliases by normalized name.
- The parser is deterministic and makes no model call.

### D8. History

- `company_events(company_id, kind, data json, created_at)` records status changes, merges and hiring-value changes.
- It mirrors the offer timeline, kept separate because companies do not belong to one offer.

## Risks / Trade-offs

- **Merging the wrong pair cannot be undone.** Mitigation: a confirmation that lists what moves. The merge is also recorded in the history of the kept company.
- **60 companies by hand is work.** Mitigation: paste entry, and A-0059 fills the ATS slug from the existing `companies.yaml`.

## Open questions

- Should Switzerland also become its own offer market, out of "rest of Europe"? That would change "What gets responses". It is not done in this change unless the owner asks.
