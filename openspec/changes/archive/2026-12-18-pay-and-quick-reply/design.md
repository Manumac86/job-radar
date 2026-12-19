# Design

## Context

- `preferences.yaml` (schema in `packages/core/src/profile/schema.ts`) has these sections:
  - `owner`: name, base_location, timezone, work_authorization, open_to_sponsorship and languages;
  - `rates`: min_hourly, min_daily_eur and target_hourly, used for scoring and for the suggested rate in drafts.
- It has no salary ranges, phone, LinkedIn URL, start date or call slots.
- Offer markets come from A-0048 (`marketOf`): home, uk, us_canada, rest_of_europe, worldwide, other and unknown. Switzerland falls in rest_of_europe.
- The Settings form edits preferences in place and keeps comments.
- CV variant recommendations exist per offer.

## Goals / Non-Goals

**Goals:**
- One consistent pay answer per scenario, always a range.
- A reply to the standard questions in seconds, with nothing invented.

**Non-Goals:**
- Choosing the numbers for the owner.
- Any writing beyond filling fixed answers.

## Decisions

### D1. New `pay` and `reply` sections

```yaml
pay:
  remote_home:  { min: …, max: …, currency: EUR }   # yearly gross
  uk:           { min: …, max: …, currency: GBP }
  switzerland:  { min: …, max: …, currency: CHF }
  freelance_day:{ min: …, max: …, currency: EUR }   # per day
reply:
  location: …
  hours: …
  start: …
  phone: …
  call_slots: …
  linkedin_url: …
```

- zod checks `min < max` and positive amounts.
- The warning about `freelance_day.min` below `rates.min_daily_eur` is shown in Settings and is not an error.
- Alternatives considered:
  - Extending `rates`. Rejected: `rates` are minimums for scoring, while these are what the owner says to a recruiter. Mixing them would let a reply quote a scoring floor.
  - Storing the phone in `secrets/`. Rejected: it is the owner's own data, used only locally, and the profile is already git-ignored. It is excluded from logs like any profile field.

### D2. A template, not a model

- Each question has one fixed sentence per language, with slots filled from the profile. Example: "I'm based in {location}." The sentences are written for Job Radar; none is taken from the coaching material.
- The reply joins the ticked answers in a fixed order, with a one-line opening and closing.
- Alternatives considered:
  - A drafting call. Rejected: the value is exact figures and speed, and a model could reword a range into a single figure.

### D3. Choosing the pay scenario

- Contract → `freelance_day`.
- Employee → `uk` when the offer's market is uk.
- Employee → `switzerland` when the offer's location text names Switzerland or a Swiss city on a short fixed list, unless it names it to exclude it ("Europe, not Switzerland"). Offers have no separate country field, so the location text is what is read.
- Employee → otherwise `remote_home`.
- With no offer, the default is `remote_home`.
- The owner can switch the scenario in every case.
- Alternatives considered:
  - Adding a Switzerland market to `marketOf`. Left to the open question in `target-companies`; this change reads the location text instead.

### D4. Language

- English by default. Spanish when the offer's description is detected as Spanish by a stop-word count.
- The owner can switch the language.
- Alternatives considered:
  - Always asking for the language. Rejected: one more click on every reply.

### D5. Where it lives

- The offer detail has a "Quick reply" panel.
- A standalone quick reply, with no offer, is reachable from the main navigation. A-0057 places it.
- Nothing is stored. The reply is rebuilt from the profile each time.

## Risks / Trade-offs

- **Fixed sentences can sound stiff.** Mitigation: the copied text can be edited before sending. The sentences are short and neutral.
