import { zonedTimeToUtc } from "@job-radar/core/time";

/** The snooze choices (redesign D5): days from today, or a date picked by the owner. */
export const SNOOZE_CHOICES = [
  { days: 1, label: "Tomorrow" },
  { days: 3, label: "In 3 days" },
  { days: 7, label: "In a week" },
] as const;

/** The local calendar date of an instant in a time zone, as y, m, d. */
function localDate(at: Date, timeZone: string): [number, number, number] {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? NaN);
  return [part("year"), part("month"), part("day")];
}

/** Midnight at the start of the day `days` from today, in the owner's time zone. */
export function snoozeUntilDays(days: number, now: Date, timeZone: string): Date {
  const [y, m, d] = localDate(now, timeZone);
  const target = new Date(Date.UTC(y, m - 1, d + days));
  return zonedTimeToUtc(
    target.getUTCFullYear(),
    target.getUTCMonth() + 1,
    target.getUTCDate(),
    0,
    0,
    timeZone,
  );
}

/** Midnight at the start of a YYYY-MM-DD date, or null for an invalid or past date. */
export function snoozeUntilDate(date: string, now: Date, timeZone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const until = zonedTimeToUtc(Number(m[1]), Number(m[2]), Number(m[3]), 0, 0, timeZone);
  return Number.isNaN(until.getTime()) || until <= now ? null : until;
}
