# job-scoring Specification

## Purpose
Scores each offer against the owner profile through the owner Claude subscription, with explanations, hard caps and a daily budget.

## Requirements

### Requirement: Structured score per offer
The system SHALL score every offer that passes the pre-filter with a structured result: overall score 0–100, sub-scores for skills fit, seniority fit, rate fit, location and time-zone eligibility, engagement fit, transferable skills, domain knowledge and critical-requirement coverage, the critical requirements themselves, a one-line summary of at most 160 characters, up to three reasons of at most 140 characters each with their source (see "Sourced reasons"), red flags, and which of the owner's offers (service lines) it matches.

#### Scenario: Offer scored
- **WHEN** a new offer passes the pre-filter
- **THEN** it receives a structured score validated against a schema, stored with the model name and timestamp

#### Scenario: Malformed model output
- **WHEN** the model returns output that fails schema validation twice
- **THEN** the offer is marked "scoring failed" with the error and can be retried manually

#### Scenario: Short by construction
- **WHEN** the model returns four reasons or a reason over 140 characters
- **THEN** the output fails schema validation and is retried as malformed output

#### Scenario: Recruiter-lens sub-scores shown
- **WHEN** the owner opens a scored offer
- **THEN** the sub-scores include transferable skills, domain knowledge and critical requirements next to skills and seniority

### Requirement: Hard eligibility rules
The system SHALL cap the overall score at 30 when the offer requires residency or the right to work in a place where the owner has none, unless the offer offers visa sponsorship or relocation support and the owner is open to relocation with sponsorship, or when the offer states a rate below the owner's minimum. It SHALL list the reason as a red flag, and the score SHALL record which rule capped it. A red flag that comes from the offer SHALL carry the offer's words as its quote, checked as in "Sourced reasons".

#### Scenario: US-only role
- **WHEN** an offer requires US work authorization, states no sponsorship, and the owner has no US right to work
- **THEN** its overall score is at most 30 with the red flag "US right to work required"

#### Scenario: UK role with sponsorship
- **WHEN** an offer requires the right to work in the UK, says "visa sponsorship available", and the owner has no UK right to work but is open to relocation with sponsorship
- **THEN** it is not capped and its eligibility is "sponsorship available"

#### Scenario: Sponsorship offered but the owner is not open to it
- **WHEN** the same offer is scored for an owner who is not open to relocation with sponsorship
- **THEN** it is capped at 30 with the red flag "UK right to work required"

#### Scenario: Requirement the owner meets
- **WHEN** an offer requires the right to work in the EU and the owner has the EU/EEA right to work
- **THEN** no eligibility cap applies

#### Scenario: Red flag with the offer's words
- **WHEN** an offer says "Must be located in the United States"
- **THEN** the red flag carries that quote

### Requirement: Leadership roles and company stage
For leadership offers (CTO, Head of Engineering, VP Engineering, Engineering Manager) the system SHALL judge seniority fit on the owner's leadership evidence and SHALL compare the company's stage and engineering team size with the profile's target (default: Seed to Series B, up to about 50 engineers), adding the red flag "company stage above target" when the company is larger or later-stage.

#### Scenario: CTO at a seed-stage startup
- **WHEN** a seed-stage startup posts a remote CTO role
- **THEN** it is scored as a leadership offer with no stage red flag, and its match lists the interim engineering lead service line

#### Scenario: CTO at a large company
- **WHEN** a company with several hundred engineers posts a CTO role
- **THEN** the score carries the red flag "company stage above target"

### Requirement: Subscription-backed model access
Scoring SHALL call Claude through the local Claude Code CLI using the owner's logged-in subscription, via the Vercel AI SDK. The system MUST NOT use an Anthropic API key. A fast model SHALL be used for scoring by default, configurable in Settings.

#### Scenario: CLI not logged in
- **WHEN** the Claude Code CLI is not authenticated
- **THEN** scoring pauses, offers queue as "awaiting score", and Settings shows how to authenticate

### Requirement: Score thresholds
The system SHALL classify offers by score as strong (default ≥ 80), possible (60–79) or weak (< 60), with thresholds editable in Settings.

#### Scenario: Strong match
- **WHEN** an offer scores 85
- **THEN** it is classified strong and triggers a strong-match notification

### Requirement: Learned preferences in scoring
The system SHALL give the scoring model the owner's active learned preferences as trusted owner preferences. An offer that matches an "avoid" preference SHALL score lower and SHALL carry a red flag naming that preference; an offer that matches a "prefer" preference MAY score higher. Learned preferences SHALL NOT override the hard eligibility rules: the cap at 30 still applies, and a "prefer" match never lifts a capped offer above it. Disabled preferences SHALL NOT be sent.

#### Scenario: Avoid preference lowers a score
- **WHEN** the active preference "Avoid crypto and web3 companies" exists and a web3 offer is scored
- **THEN** its score is lower than without the preference and its red flags include "Matches what you avoid: crypto and web3 companies"

#### Scenario: Hard cap still wins
- **WHEN** an offer requires US work authorization and matches a "prefer" preference
- **THEN** its overall score is still at most 30

### Requirement: Company profile in scoring
When a company profile exists, the system SHALL give it to the scoring model with its sources, and SHALL use it for the leadership stage and team-size comparison instead of guessing from the offer. Finishing a research SHALL rescore the open offers of that company, within the scoring budget. Hard eligibility rules SHALL still apply after the model.

#### Scenario: Stage known after research
- **WHEN** a Head of Engineering offer scored without stage data is researched and the company is Series D with 400 engineers
- **THEN** the offer is rescored and its red flags include "company stage above target"

### Requirement: CV variant recommendation
When CV variants exist, the same scoring call SHALL also return the recommended variant for the offer, a one-sentence reason, and up to five gaps: offer requirements the master CV supports but the recommended variant does not show. Fit SHALL still be judged against the master CV, so variants SHALL NOT change the overall score or sub-scores.

#### Scenario: Leadership offer
- **WHEN** variants "AI Engineer" and "Tech Lead" exist and a Head of Engineering offer is scored
- **THEN** the score recommends "Tech Lead" with a reason, and the offer detail shows "Recommended CV: Tech Lead"

#### Scenario: Gap shown
- **WHEN** an offer asks for Kubernetes, the master CV mentions Kubernetes and the recommended variant does not
- **THEN** the gaps include Kubernetes and the offer detail lists it under the recommendation

#### Scenario: Unknown variant in model output
- **WHEN** the model names a variant that does not exist
- **THEN** the score is stored without a recommendation and the offer detail shows no recommendation

#### Scenario: Recommendation does not change the score
- **WHEN** the same offer is scored with and without variants and the model returns the same fit
- **THEN** the overall score and sub-scores are stored identically and the hard eligibility rules apply as before

### Requirement: Preferred regions
The system SHALL add the owner's preferred-region bonus (default 5 points, at most 20) to the overall score of an offer located in, or open to, one of the owner's preferred regions, remote or hybrid, after the model scores it and up to 100. Only an offer whose eligibility is "eligible" or "sponsorship available" SHALL get the bonus. The score SHALL record the bonus and the region that earned it, and the offer SHALL show both.

#### Scenario: Remote role open to Spain
- **WHEN** the preferred regions are [Spain] with a bonus of 5 and the model scores an eligible remote offer open to "Spain, Portugal" at 74
- **THEN** its overall score is 79 and the offer shows "+5 preferred region (Spain)"

#### Scenario: Capped offer in Spain
- **WHEN** an offer in Spain requires a work authorization the owner does not have
- **THEN** its score stays capped at 30 with no bonus

#### Scenario: Remote role elsewhere
- **WHEN** the same profile receives a remote US offer
- **THEN** it gets no bonus and is scored as before

#### Scenario: Preferred region the owner cannot work in
- **WHEN** London is a preferred region, the owner has no UK right to work, and a hybrid London offer states neither sponsorship nor relocation
- **THEN** it gets no bonus

#### Scenario: Preferred region with relocation support
- **WHEN** the same London offer says the company supports relocation and the owner is open to relocation with sponsorship
- **THEN** it gets the London bonus and its eligibility is "sponsorship available"

### Requirement: Eligibility signals
Scoring SHALL extract from each offer:
- where it requires residency or the right to work;
- whether visa sponsorship is offered, refused or not stated;
- whether relocation support is offered;
- the regions or time zones it is restricted to;
- whether it is office-first;
- the countries the job is in;
- up to three quotes from the offer as evidence, each at most 160 characters.

#### Scenario: Regional restriction extracted
- **WHEN** an offer says "Remote within Europe, CET ±2 hours"
- **THEN** its signals list the restriction to Europe and the CET overlap, with that sentence as evidence

#### Scenario: Evidence is only quoted
- **WHEN** the model returns evidence that does not appear in the offer text
- **THEN** that evidence is dropped, and the signals are kept

### Requirement: Eligibility status
Each scored offer SHALL have one eligibility status, decided by fixed rules from the signals and the profile:
- "not eligible" when the hard eligibility cap applies;
- "likely not eligible" when the likely-ineligible penalty applies;
- "sponsorship available" when the owner lacks the right to work where the job is but sponsorship or relocation lifts it;
- "eligible" otherwise.

#### Scenario: Remote role open to the EU
- **WHEN** the owner has the EU/EEA right to work and a remote offer says "Remote, EMEA"
- **THEN** its eligibility is "eligible"

#### Scenario: Status kept with the score
- **WHEN** an offer is rescored
- **THEN** the new score row records the new status and the previous row keeps its own

### Requirement: Likely-ineligible penalty
An offer located only in countries where the owner has no right to work, stating no openness to a region where the owner has it and no sponsorship or relocation that the owner is open to, SHALL lose the configured penalty (default 20 points, 0 to 50) and get the red flag "Likely <place> only". The penalty SHALL NOT apply to a capped offer. The owner SHALL edit the penalty in Settings → Scoring.

#### Scenario: Remote role located in the US
- **WHEN** a remote offer is located in "San Francisco, CA" with no other region and nothing about sponsorship, and the model scores it 78
- **THEN** its overall score is 58, its eligibility is "likely not eligible", and it has the red flag "Likely US/Canada only"

#### Scenario: Remote role open worldwide
- **WHEN** a remote offer located in New York says "we hire anywhere"
- **THEN** no penalty applies and its eligibility is "eligible"

#### Scenario: Penalty set to zero
- **WHEN** the owner sets the penalty to 0
- **THEN** such an offer keeps its model score but still shows "likely not eligible" and the red flag

### Requirement: Market of an offer
Each scored offer SHALL have a market: the home country (the country of the owner's base location), UK, US/Canada, rest of Europe, worldwide, other or unknown. It SHALL come from the countries the job is in and its regional restrictions, never from a hardcoded country.

#### Scenario: Spanish city
- **WHEN** the owner's base location is in Spain and an offer is located in "Valencia"
- **THEN** its market is the home country, Spain

#### Scenario: Worldwide remote
- **WHEN** a remote offer says it hires anywhere and names no country
- **THEN** its market is "worldwide"

### Requirement: Scoring version
Each score SHALL record the version of the scoring rules and prompt that produced it. A change to the score's fields, prompt or rules SHALL raise the version.

#### Scenario: Older score
- **WHEN** an offer was scored before this change
- **THEN** its score has version 1 and shows no eligibility status

### Requirement: Eligibility backfill
The system SHALL offer a rescore of offers whose latest score has an older version: applied offers first, then open offers by score. It SHALL queue at most 200 at a time so new offers are still scored first, stay within the daily scoring cap, resume the next day, keep the previous scores in history and send no new-offer alerts. A report SHALL count applications by market and eligibility, and how many would be capped.

#### Scenario: Backfill over two days
- **WHEN** 400 offers need a rescore and the daily cap is 300
- **THEN** up to 200 are rescored on the first day, applied offers first, and the rest on the following days

#### Scenario: Report after the backfill
- **WHEN** the owner runs the eligibility report
- **THEN** it prints, for each market, the applications by eligibility status and how many are capped, with their replies

#### Scenario: No alerts
- **WHEN** a backfilled offer now scores above the strong threshold
- **THEN** no new-offer alert is sent for it

### Requirement: Critical requirements
Scoring SHALL list the offer's must-have requirements (at most 8), each marked met, partly met or missing, with evidence from the master CV for met and partly met. Coverage SHALL be 100 × (met + half of partly met) ÷ the number listed; with none listed it SHALL equal the skills sub-score. Each missing requirement SHALL add the red flag "Missing: <requirement>".

#### Scenario: One must-have missing
- **WHEN** an offer lists four must-haves and the master CV shows three, with nothing about the fourth, "Kubernetes in production"
- **THEN** coverage is 75 and the red flags include "Missing: Kubernetes in production"

#### Scenario: Evidence comes from the CV
- **WHEN** a requirement is marked met with evidence that does not appear in the master CV
- **THEN** it is stored as partly met with no evidence

### Requirement: Weighted overall score
The overall score SHALL be the weighted mean of the sub-scores using the owner's weights, before the hard eligibility rules, the likely-ineligible penalty and the preferred-region bonus apply. The model's own overall SHALL be stored as "model overall" for comparison.

#### Scenario: Default weights
- **WHEN** an offer has every sub-score at 80 except critical-requirement coverage at 40, with the default weights
- **THEN** its overall score is the weighted mean, lower than 80, and the model's own overall is stored next to it

#### Scenario: Cap still wins
- **WHEN** the weighted overall is 85 and the offer requires a right to work the owner does not have
- **THEN** the overall is capped at 30

### Requirement: Recompute after a weight change
When the owner saves new weights, the system SHALL recompute the overall score of every offer whose latest score has the recruiter-lens sub-scores, from the stored sub-scores and with no model call, and SHALL add the result to its history.

#### Scenario: Weight raised
- **WHEN** the owner raises the critical-requirements weight and saves
- **THEN** each offer's score changes without any scoring call being spent, and the history shows the previous value

### Requirement: Rescore one offer
The offer page SHALL offer a "Rescore" action in its Why block, also when the offer has no score or its scoring failed. It SHALL queue that one offer for scoring like any other scoring: within the daily budget, after a pause ends, with the current profile, preferences and CV variants. While queued the offer SHALL read "Awaiting score"; the new score SHALL replace the current one and the previous one SHALL stay in the score history.

#### Scenario: Old score without must-haves
- **WHEN** the owner opens an offer whose score shows "Must-haves not checked yet" and clicks "Rescore"
- **THEN** the offer reads "Awaiting score", and once scored the card shows its must-haves met and the score history has both scores

#### Scenario: Scoring failed
- **WHEN** the owner clicks "Rescore" on an offer whose scoring failed
- **THEN** it is queued again and its error is cleared once a score is stored

#### Scenario: Scoring paused
- **WHEN** scoring is paused (Claude Code not logged in, or the daily cap reached) and the owner clicks "Rescore"
- **THEN** the pause stays, the message says the offer will be scored when scoring resumes, and the offer reads "Awaiting score" until then

#### Scenario: Filtered offer
- **WHEN** the owner opens an offer filtered before any score
- **THEN** it has no "Rescore", because filtered offers are never scored

### Requirement: Sourced reasons
Each reason in a score SHALL name its source, the offer or the CV, and SHALL carry a quote of at most 200 characters from that source. After the model answers and before the score is stored, the system SHALL check each quote against the offer text or the master CV after case and whitespace folding. A reason whose quote is not found SHALL keep its sentence, drop its quote and be stored as having no source. The check SHALL be deterministic and SHALL NOT call the model again.

#### Scenario: Quote found in the CV
- **WHEN** a reason says "You have built ranking in production" with source CV and the quote "Built the ranking and retrieval service"
- **AND** that line appears in the master CV
- **THEN** the reason is stored with its source and quote

#### Scenario: Quote not found
- **WHEN** a reason cites the offer with a quote that does not appear in the offer text
- **THEN** the reason is stored without a quote and is shown as "no source"

#### Scenario: Older scores
- **WHEN** an offer's score is from a scoring version before 4
- **THEN** its rationale is shown as before, with no reasons, until the owner rescores it
