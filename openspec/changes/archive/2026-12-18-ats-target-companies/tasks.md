## 1. Companies as the polling list

- [x] 1.1 Write a migration that adds `poll_board`, `board_read_at`, `board_open_roles` and `board_error` to `companies`. Verified by a migration test.
- [x] 1.2 Make the ATS source read its list from companies that have an ATS, a slug and `poll_board` on (D1), and write the board status per company (D5). Verified by adapter tests with fictional boards, including one that fails.
- [x] 1.3 Add the one-time import of `companies.yaml` and the seed file, with the rename (D2). Verified by tests: a fresh import, an entry matching an existing company, a disabled entry, and a second start that imports nothing.

## 2. Boards

- [x] 2.1 Check Workable's documented account endpoint against one live public board, and record the response fields in the design. Then add the Workable adapter (D4), with fixtures written from that check. Verified by an adapter test on the fixtures.
- [x] 2.2 Add the careers-URL parser (D3). Verified by unit tests for every supported URL form, URLs with paths and query strings, and an unknown URL.
- [x] 2.3 Add "Check board", a single request through the polite fetcher. Verified by a test with a mocked board, showing the count and an error.

## 3. Screens

- [x] 3.1 Add the careers URL, ATS, slug and polling switch to the company form, with "Check board" and the board status. Replace the Settings note about `companies.yaml`. Verified by a Playwright test on fictional data, with the network mocked.

## 4. Docs and gate

- [x] 4.1 Update the README source list and the docs on adding a company's board. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
