# Proposal

Ledger item: A-0063.

## Why

Recruiters ask the same questions first: where the owner is based, what pay they expect, hours, start date, a phone number, when they can talk, a LinkedIn profile and a CV. The owner answers them by hand each time. Under pressure, a single pay figure comes out, or the wrong one for the market.

The coaching advice is to always give a range for the scenario in question. The profile holds only minimum rates for scoring. It has no salary ranges per market and none of the reply facts.

## What Changes

- **Pay ranges per scenario**, in the profile and edited in Settings:

  | Scenario | Pay | Default currency |
  |---|---|---|
  | Remote from the home country | yearly gross | EUR |
  | UK | yearly gross | GBP |
  | Switzerland | yearly gross | CHF |
  | Freelance | day rate | EUR |

  - Every scenario is a range: the minimum must be lower than the maximum, so a single figure cannot be saved.
  - Each scenario is optional.
  - Settings warns when the freelance range starts below the minimum day rate already used for scoring.
- **Reply facts**, in the profile:
  - a location line;
  - working hours and time-zone overlap;
  - availability or notice for the start date;
  - phone;
  - preferred call slots;
  - LinkedIn URL.
- **Recruiter quick reply.** From an offer, or with no offer (for a recruiter who writes about a role Job Radar does not have):
  1. The owner ticks the questions the recruiter asked: location, pay, hours, start date, phone, call slots, LinkedIn, CV.
  2. The owner chooses employee or contract, and English or Spanish.
  3. Job Radar fills a short reply from the profile.
  - The pay scenario comes from the offer's market and location, and the owner can switch it. Contract always uses the freelance day rate.
  - The CV answer names the CV variant recommended for the offer.
  - A question whose fact is missing from the profile is left as `[TO FILL: …]`, never invented.
  - The reply is a template filled in code. No model is called, so the figures are exactly the profile's.
  - It is copied, never sent.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `candidate-profile`: new requirements "Pay ranges per scenario" and "Reply facts".
- `application-drafts`: new requirements "Recruiter quick reply" and "Quick reply pay scenario".

## Impact

- `packages/core`:
  - `pay` and `reply` sections in the preferences schema;
  - the reply templates in English and Spanish (Job Radar's own wording);
  - the scenario choice.
- `apps/web`: Settings fields, and the quick reply on the offer detail and as a standalone tool. Placement follows the A-0057 redesign.
- `profile-seed/`: fictional ranges and reply facts.
- No LLM calls and no network. Reply facts stay in the local profile. The contacts rule that keeps people's details out of prompts is unaffected, since no prompt is made.
- Out of scope:
  - negotiating advice;
  - salary research;
  - sending anything.
