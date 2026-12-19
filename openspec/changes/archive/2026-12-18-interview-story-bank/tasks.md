## 1. Profile file

- [x] 1.1 Add the `interview.yaml` schema and loader (D1), with per-story errors. Add a fictional example to `profile-seed/`. Verified by schema tests: missing file, a valid file, a bad theme, and a duplicate id.
- [x] 1.2 Add the Settings editors for stories, career answers and questions, plus the raw YAML view. Verified by a Playwright test that adds a story and a career answer.

## 2. Matching

- [x] 2.1 Add the role-level classifier (D4). Verified by unit tests on IC, management and borderline titles.
- [x] 2.2 Add the matching call and its checks (D2). Verified by unit tests with a stubbed model:
  - an unknown story id is dropped;
  - a CV line not in the CV is dropped;
  - more than four items are cut to four;
  - an empty bank makes no call.
- [x] 2.3 Write a migration that adds `story_suggestions`, with the staleness rule (D3). Verified by query tests for bank and score changes.
- [x] 2.4 Add the triggers on shortlist and on interview stages, within the drafts cap. Verified by worker tests with a stubbed model.

## 3. Screens

- [x] 3.1 Show suggested stories on the offer detail (folded), with "Suggest" and "Suggest again". Show stories, career answers and the owner's questions in the interview prep sheet. Verified by a Playwright test on fictional data with a stubbed model.

## 4. Docs and gate

- [x] 4.1 Update the user docs on the story bank, career answers and what is sent to the model. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
