// Today's queue, read with the owner's preferences and time zone (redesign group 6).
import type { Preferences } from "@job-radar/core";
import { appTimeZone, dayIn, nextMidnight } from "@job-radar/core/time";
import { todayQueue, type Db, type TodayQueue } from "@job-radar/db";

export function loadToday(
  d: Db,
  prefs: Preferences | null,
  now = new Date(),
  countOnly = false,
): TodayQueue {
  const tz = appTimeZone();
  return todayQueue(d, {
    now,
    today: dayIn(now, tz),
    endOfToday: nextMidnight(now, tz),
    possibleThreshold: prefs?.scoring.thresholds.possible ?? 60,
    followUpDays: prefs?.notifications.follow_up_days ?? [7],
    // null turns outreach follow-ups off, as it does for the worker's reminders.
    outreachFollowUpDays: prefs ? prefs.notifications.outreach_follow_up_days : 5,
    countOnly,
  });
}
