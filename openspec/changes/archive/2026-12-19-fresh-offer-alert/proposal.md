# Proposal

Ledger item: A-0052.

## Why

Replies come more often to applications sent in the first days after an offer is posted. Job Radar already stores when an offer was posted and when it was first seen. It only alerts on strong matches, though. A possible match that is still fresh, and that the owner could apply to today, stays quiet until the daily digest.

## What Changes

- **Already in place; checked, not rebuilt:**
  - offers store the posted date when the source gives one, and the first-seen date always;
  - applications store their applied date;
  - "What gets responses" groups applications by time from posting to applying, using the posted date when known and the first-seen date otherwise.
- **Fresh-offer alert.** When an offer is scored and all of these hold, Job Radar sends one alert "Fresh offer" to the notification center and to Telegram:
  - it is eligible, or sponsorship is available;
  - its score is at or above the possible threshold;
  - it was posted less than 48 hours ago.

  The alert gives the title, company, score, rate, how long ago it was posted, and the first sentence of the rationale. It is sent once per offer and follows quiet hours like the strong-match alert.
- **A strong match that is also fresh** gets one message, not two: the strong-match alert adds "Posted 5 h ago".
- **Only a known posted date counts.** An offer whose source gives no posted date never gets a fresh-offer alert, because its first-seen date can be much later than its posting.
- **"What gets responses"** says how many applications were grouped by their first-seen date because the posted date was unknown. Example: "12 of 40 by first-seen date (posting date unknown)".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `notifications`: new requirements "Fresh-offer alert" and "Fresh-offer alert delivery".
- `application-pipeline`: "Response patterns" states which date measures the time from posting to applying and that the fallback is counted.

## Impact

- `apps/worker`: the fresh-offer check when an offer is scored, the new message, and the posting age in the strong-match message.
- `packages/db`: a new notification kind `fresh_offer`.
- `apps/web`:
  - the label in the notification center;
  - the first-seen note in "What gets responses".
- No new LLM calls, sources or network requests.
- Out of scope:
  - a setting for the 48-hour window;
  - alerts for offers that have no score yet.
