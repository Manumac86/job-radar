# Design

## Context

- Offers have `postedAt`, which is nullable, and `firstSeenAt`, which is always set.
- The scoring service calls `onScored(offer, score)`. That hook raises the strong-match notification, which carries the dedupe key `strong_match:<id>`.
- Quiet hours and the Telegram kinds live in the Telegram notifier.
- The response-pattern query buckets `postedAt ?? firstSeenAt`.

## Goals / Non-Goals

**Goals:**
- One alert per offer, raised at scoring time.
- No change to strong-match behaviour other than the extra line.

**Non-Goals:**
- Alerts for offers that are waiting for a score.
- Making the window configurable.

## Decisions

### D1. Check freshness when the offer is scored

The scoring hook gets a second branch. If the offer is not strong, is eligible, scores at or above the possible threshold and is fresh, it raises a `fresh_offer` notification with the dedupe key `fresh_offer:<id>`.

- **Measure age at scoring time.** A queue paused overnight can make an offer stale by the time it is scored. Alerting then would be wrong, so the age is measured when the score lands.
- **Alternative:** check at ingestion. Rejected: the score is not known yet at that point.

### D2. Use the posted date only

The first-seen date is when Job Radar found the offer, not when it was posted.

- **Alternative:** fall back to first-seen. Rejected: a new source, or the first run after an install, would alert on months-old offers.

### D3. One message for a strong and fresh offer

The strong-match alert adds a "Posted N h ago" line, or "Posted N d ago" from 48 hours on, whenever a posted date is known.

- **Alternative:** send both alerts. Rejected: two pings for the same offer.
- **Order matters.** A strong match rescored lower gets no fresh-offer alert. A fresh offer later rescored strong (after company research, or "Rescore open offers") does get the strong-match alert as well: it is new information, it comes with a draft, and strong-match behaviour stays as it was.

### D4. What counts as eligible

The eligibility status must be `eligible` or `sponsorship_available`. The scoring rules already push a not-eligible offer below the threshold; the explicit check guards against weights the owner has tuned.

### D5. Show the fallback count in the speed grouping

Keep the fallback, so applications without a posted date are not lost, and return the number that used it. The web view prints that number under the grouping.

- **Alternative:** a separate "Posting date unknown" bucket. Rejected: the owner loses the speed signal for every source that has no dates.

## Risks / Trade-offs

- [A source's posted date is the repost date, not the first posting] → The alert still marks the offer as visible and fresh in that source, which is what matters for replies.
- [The posting age is the age at scoring time] → An alert held through quiet hours still says the age it had when scored, so it can be a few hours older when read. The alert is about the offer being fresh when Job Radar found it; the owner sees its posted date in the app.
- [Telegram noise on a busy day] → Only possible-or-better, eligible offers qualify, once each, and quiet hours apply.
