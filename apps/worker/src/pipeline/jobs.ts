import { appTimeZone, dayIn } from "@job-radar/core";
import {
  applicationsWithoutResponse,
  markContactReminded,
  outreachFollowUpsDue,
  followUpsDue,
  interviewsNeedingReminder,
  markNoResponseSuggested,
  markReminderSent,
  returnFromSnooze,
  type Db,
} from "@job-radar/db";
import { log } from "../log";
import type { Notifier } from "../notifier";

/** 14 days in "applied" with no update: suggest "no response" and a follow-up, once. */
export function suggestNoResponse(db: Db, notifier: Notifier, now = new Date()): number {
  let count = 0;
  for (const { application, offer } of applicationsWithoutResponse(db, now)) {
    notifier.notify({
      kind: "no_response",
      title: `No response from ${offer.companyName} after 14 days`,
      body: `Your application for ${offer.title} has had no update for 14 days. Mark it as "No response", or set a follow-up reminder on the pipeline board.`,
      offerId: offer.id,
      applicationId: application.id,
      dedupeKey: `no_response:${application.id}`,
    });
    markNoResponseSuggested(db, application.id, now);
    count++;
  }
  return count;
}

/** Interviews within the next 24 h get one reminder (again only if rescheduled). */
export function sendInterviewReminders(db: Db, notifier: Notifier, now = new Date()): number {
  let count = 0;
  for (const { interview, application, offer } of interviewsNeedingReminder(db, now)) {
    const when = new Intl.DateTimeFormat("en-GB", {
      timeZone: interview.timeZone,
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(interview.scheduledAt);
    notifier.notify({
      kind: "interview_reminder",
      title: `Interview with ${offer.companyName}: ${when}`,
      body: [
        `${interview.type.replace(/_/g, " ")} interview for ${offer.title}.`,
        interview.link ? `Link: ${interview.link}` : "",
        interview.interviewers.length ? `With: ${interview.interviewers.join(", ")}` : "",
        interview.prepNotes ? `Prep: ${interview.prepNotes}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
      offerId: offer.id,
      applicationId: application.id,
      dedupeKey: `interview_reminder:${interview.id}:${interview.scheduledAt.getTime()}`,
    });
    markReminderSent(db, interview.id, now);
    count++;
  }
  return count;
}

/** Telegram reminder after N days in "applied" with no news, once per threshold. */
export function sendFollowUpReminders(
  db: Db,
  notifier: Notifier,
  days: number[],
  now = new Date(),
): number {
  let count = 0;
  for (const { application, offer, days: d, dedupeKey } of followUpsDue(db, days, now)) {
    const applied = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: appTimeZone(),
    }).format(application.appliedAt);
    notifier.notify({
      kind: "follow_up",
      title: `Follow up with ${offer.companyName}? ${d} days without news`,
      body: `You applied for ${offer.title} on ${applied} and nothing has changed for ${d} days. A short, polite follow-up often gets a reply: restate your fit in one line and ask about next steps. Log any answer on the pipeline board to stop these reminders.`,
      offerId: offer.id,
      applicationId: application.id,
      dedupeKey,
    });
    count++;
  }
  return count;
}

/**
 * The daily snooze pass (redesign D5): offers whose snooze has run out get their "Back from
 * snooze" note. No model is called; the lists already show them from their day on.
 */
export function backFromSnooze(db: Db, now = new Date()): number {
  const n = returnFromSnooze(db, now);
  if (n) log.info("offers back from snooze", { offers: n });
  return n;
}

const CHANNEL_WORDS: Record<string, string> = {
  linkedin: "on LinkedIn",
  email: "by email",
  phone: "by phone",
  event: "at an event",
  other: "",
};

/**
 * Outreach follow-ups (company-people-outreach D4): a first message or follow-up with nothing
 * logged for that person since, after `days` days, raises one follow-up reminder. The reminder
 * goes to the owner only; no model sees it.
 */
export function sendOutreachFollowUps(
  db: Db,
  notifier: Notifier,
  days: number | null,
  now = new Date(),
): number {
  if (!days) return 0;
  let count = 0;
  for (const entry of outreachFollowUpsDue(db, days, dayIn(now, appTimeZone()))) {
    const at = entry.companyName ? ` at ${entry.companyName}` : "";
    const how = CHANNEL_WORDS[entry.channel] ?? "";
    notifier.notify({
      kind: "follow_up",
      title: `Follow up with ${entry.personName}${at}? No reply in ${days} days`,
      body: `You wrote to ${entry.personName}${at}${how ? ` ${how}` : ""} on ${entry.occurredOn} and nothing is logged since. A short, friendly follow-up often gets an answer. Log a reply or the follow-up on their page to reset this.`,
      offerId: entry.offerId,
      dedupeKey: `outreach_follow_up:${entry.id}`,
    });
    markContactReminded(db, entry.id, now);
    count++;
  }
  return count;
}
