## ADDED Requirements

### Requirement: CV results check
The owner SHALL be able to check the master CV or any CV variant from Settings. The check SHALL list every bullet in the experience entries that states no measurable result, found without any model: a bullet with no digit, percentage, amount or count word. For each listed bullet, it SHALL show one question suggesting which result to ask the owner for. A suggested question SHALL contain no number. The check SHALL never change the CV.

#### Scenario: Bullet without a result
- **WHEN** a variant has the bullet "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system." and the owner clicks "Check"
- **THEN** that bullet is listed under "No measurable result" with a question such as "How many merchants used the dashboard?"

#### Scenario: Bullet with a result
- **WHEN** a bullet reads "cut page load time by half"
- **THEN** it is not listed

#### Scenario: Suggestion with a number
- **WHEN** the model's suggestion for a bullet is "Say it served 5,000 merchants"
- **THEN** the suggestion is discarded and the bullet is listed with "Ask yourself which result this work had"

### Requirement: CV consistency check
The same check SHALL compare the CV being checked with the master CV and with the story bank, and list contradictions in job titles, dates, stack and language level. Each contradiction SHALL quote the text from both sides word for word and name where the other side comes from (the master CV or a story's title). A contradiction whose quotes are not found verbatim SHALL be dropped. The master CV SHALL be compared with the story bank only.

#### Scenario: Stack contradiction
- **WHEN** a variant says "vector search with MongoDB Atlas" and the story "Search relaunch" says "we moved the embeddings to Milvus"
- **THEN** one stack contradiction is listed with both quotes and "Story: Search relaunch"

#### Scenario: Dates contradiction
- **WHEN** the master CV gives a role as "2021 – 2023" and a variant gives the same role as "2020 – 2023"
- **THEN** one dates contradiction is listed with both quotes and "Master CV"

#### Scenario: Invented quote
- **WHEN** the model returns a contradiction quoting text that is not in the variant
- **THEN** that contradiction is not shown

#### Scenario: No story bank
- **WHEN** the profile has no interview file and the owner checks a variant
- **THEN** the variant is compared with the master CV only, and the result says the story bank is empty

### Requirement: CV check results kept
The last result of each CV's check SHALL be kept and shown with its date. When the checked CV, the master CV or the story bank changes afterwards, the result SHALL be marked "Out of date: check again". A check SHALL be one model call counted in the daily budget, run only when the owner asks.

#### Scenario: CV edited after a check
- **WHEN** the owner checks a variant and then edits it
- **THEN** the result is still shown, marked "Out of date: check again"

#### Scenario: Daily budget reached
- **WHEN** the daily model budget is used up and the owner clicks "Check"
- **THEN** the results check without the questions is shown, and the page says the questions and the consistency check need budget tomorrow
