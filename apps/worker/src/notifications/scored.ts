import type { Notifier } from "../notifier";
import {
  hasNotification,
  type Db,
  type NotificationInput,
  type Offer,
  type Score,
} from "@job-radar/db";
import { freshOfferNotification, isFreshOffer, strongMatchNotification } from "./messages";

/**
 * The alert a newly scored offer raises, if any (notifications spec): the strong-match alert for
 * a strong match, which says how long ago the offer was posted, or the fresh-offer alert
 * (fresh-offer-alert D1–D4). An offer that already had a strong-match alert gets no fresh-offer
 * alert when a rescore lowers it to possible. A fresh offer later rescored strong does get the
 * strong-match alert: it is new information and comes with a draft (D3).
 */
export function scoredOfferAlert(db: Db, offer: Offer, score: Score): NotificationInput | null {
  if (score.scoreClass === "strong") return strongMatchNotification(offer, score);
  if (!isFreshOffer(offer, score)) return null;
  if (hasNotification(db, `strong_match:${offer.id}`)) return null;
  return freshOfferNotification(offer, score);
}

/** The scoring hook's alert: stores and delivers it (once per offer). Returns the kind sent. */
export function notifyScoredOffer(
  db: Db,
  notifier: Pick<Notifier, "notify">,
  offer: Offer,
  score: Score,
): NotificationInput["kind"] | null {
  const alert = scoredOfferAlert(db, offer, score);
  if (!alert) return null;
  return notifier.notify(alert) ? alert.kind : null;
}
