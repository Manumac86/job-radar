## 1. Conversations

- [x] 1.1 Write a migration that adds `conversations`, `conversation_applications`, `repost_decisions` and `offers.merged_into` (D1, D4). Verified by a migration test on a database from before this change.
- [x] 1.2 Add conversation queries: create with linked applications, list per application, remove; stages untouched. Verified by query tests: one call linked to four applications, removal, and an unchanged stage.
- [x] 1.3 Add the conversation form to the application drawer, offering the other open applications at the same company, and the list on each application. Verified by a Playwright test on fictional data.

## 2. Metrics

- [x] 2.1 Count conversations per period and applications that reached a conversation per market (D2). Verified by query tests: one call linked to four applications counts once, and four in the funnel.
- [x] 2.2 Show conversations per week with its trend on Metrics, the conversation column in the funnel by market, and the weekly plan's conversations row without a target. Verified by a Playwright test and a render test.

## 3. Reposts

- [x] 3.1 Add the title-similarity rule in core (D3). Verified by unit tests: a qualifier in parentheses, a reordered title, different roles, and one-word titles.
- [x] 3.2 Add repost candidates and merging in the database, with merged offers left out of lists and counts (D4). Verified by query tests: a candidate 20 days apart, not the same, a merge moving links, notes and people, and a refused merge when both have applications.
- [x] 3.3 Show "Possible repost" on the offer detail with Merge and Not the same. Verified by a Playwright test on fictional data.

## 4. Docs and gate

- [x] 4.1 Update the user docs on conversations, the funnel and reposts. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
