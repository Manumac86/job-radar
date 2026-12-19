# Proposal

Ledger item: A-0048.

## Why

Job Radar already caps an offer at 30 when its text says it requires residency or work authorization the owner does not have. That is not enough, for three reasons:

- **Most offers do not say it.** A remote role located only in the US, or a hybrid role in London, rarely states "US only" or "right to work in the UK". The application form asks, and rejects automatically.
- **Sponsorship is not read.** The owner can take a role abroad when the company sponsors a visa or supports relocation. Job Radar ignores that, so it can neither tell those offers apart nor lift the cap for them.
- **The owner cannot see why.** The cap shows only as a red flag, with no quote from the offer, and the preferred-region bonus can still reward a region the owner cannot work in.

The owner keeps markets such as the UK and the US in their preferred and accepted regions, because they are open to relocating with a visa. What they need is to filter out the offers in those markets that offer neither sponsorship nor relocation.

## What Changes

- **Profile**: the owner states where they have the right to work (the existing work-authorization list, edited as a clear list of regions in Settings) and whether they are open to relocation with visa sponsorship. Both are edited in the app.
- **Eligibility signals**: scoring extracts from each offer:
  - where the offer requires the right to work or residency;
  - whether visa sponsorship is offered, refused or not stated;
  - whether relocation support is offered;
  - regional restrictions, such as "Remote within Europe", "EMEA", "CET overlap", "US-based" or US time-zone overlap;
  - whether the role is office-first;
  - the countries the job is in;
  - up to three short quotes from the offer as evidence.
- **Eligibility status**: each scored offer gets one of four statuses, decided by fixed rules, not by the model:
  - eligible;
  - sponsorship available;
  - likely not eligible;
  - not eligible.
- **Hard cap (extended)**: an offer that requires the right to work where the owner has none, and offers no sponsorship or relocation the owner is open to, is capped at 30 with the red flag "<place> right to work required", for example "UK right to work required". This replaces "<place> residency required".
- **Soft penalty (new)**: a remote or hybrid offer located only in countries where the owner has no right to work, which states no openness to the owner's regions and no sponsorship, is "likely not eligible". It loses a configurable number of points (default 20) and gets the red flag "Likely <place> only", for example "Likely US/Canada only". It is not capped.
- **Preferred-region bonus**: given only to offers the owner can take (eligible or sponsorship available). A London offer with relocation support still earns the London bonus; one without does not.
- **Offer detail**: an "Eligibility" line with the status and the quotes from the offer.
- **Offers list**: an "Eligibility" filter, and a "Show not eligible" switch, off by default. With it off, offers that are not eligible or likely not eligible are left out, like applied offers.
- **Market**: each scored offer gets a market (home country, UK, US/Canada, rest of Europe, worldwide, other or unknown), from the job's countries and the owner's base location. Nothing is hardcoded to one country.
- **Response patterns**: "What gets responses" adds two groupings: market and eligibility.
- **Backfill**: a budgeted rescore of applied offers first, then open offers, with no new-offer alerts. A report counts applications by market and eligibility, including how many would have been capped.
- **Scoring version**: each score records the scoring version that produced it, so old and new scores can be told apart.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-profile`: new requirement "Work authorization and sponsorship".
- `job-scoring`:
  - modified requirements "Hard eligibility rules" and "Preferred regions";
  - new requirements "Eligibility signals", "Eligibility status", "Likely-ineligible penalty", "Market of an offer", "Scoring version" and "Eligibility backfill".
- `job-dashboard`: new requirements "Eligibility on the offer detail" and "Eligibility in the offers list".
- `application-pipeline`: new requirement "Response patterns by market and eligibility".

## Impact

- `packages/core`:
  - profile schema (`owner.open_to_sponsorship`);
  - scoring schema, prompt and rules (eligibility signals, status, penalty, market);
  - a new `scoring.likely_ineligible_penalty` preference.
- `packages/db`:
  - new columns on `scores` (scoring version, eligibility, evidence, market, cap reason);
  - new columns on `offers` (eligibility, market) for filtering;
  - a migration.
- `apps/worker`: backfill job and report command; alerts skipped during the backfill.
- `apps/web`: Settings (right to work, sponsorship), offer detail, offers list filter, "What gets responses".
- LLM budget: the backfill spends scoring calls within the daily cap and resumes the next day.
- Out of scope:
  - recruiter-lens sub-scores and the calibration report (A-0049);
  - the Mark as applied fields (A-0050).
