# Tasks

## 1. Alert

- [x] 1.1 Add the `fresh_offer` notification kind, the message builder with the posting age, and the "Posted N h ago" line in the strong-match message (D3). Verified by unit tests on the message text in hours and days, with and without a posted date.
- [x] 1.2 Raise the alert from the scoring hook with the dedupe key `fresh_offer:<id>`, send it to Telegram, and hold it in quiet hours (D1, D2, D4). Verified by worker tests for the spec scenarios: fresh possible, fresh strong, posted 3 days ago, not eligible, no posted date, rescored, and quiet hours.
- [x] 1.3 Label "Fresh offer" in the notification center. Verified by a Playwright test on a seeded fictional notification.

## 2. Response patterns

- [x] 2.1 Return the number of applications grouped by first-seen date, and show "N of M by first-seen date (posting date unknown)" under the time-to-apply grouping (D5). Verified by a query test and a Playwright test on fictional applications.

## 3. Docs and gate

- [x] 3.1 Update the user docs on notifications. Verified by review.
- [x] 3.2 Run `pnpm verify`. Verified when it passes.
