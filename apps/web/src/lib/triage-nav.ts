import "server-only";
import { listOffers } from "@job-radar/db";
import { offerHref } from "@/app/offers/back-link";
import { db } from "@/lib/db";
import { parseOfferFilters, type SearchParams } from "@/lib/offer-filters";

/** Query keys of the triage view itself, which are not part of the list's filters. */
const VIEW_KEYS = ["view", "sel", "i"];

/** The list's own query: its filters, sort and search, without the view's keys. */
export function listQueryOf(sp: SearchParams): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp))
    if (!VIEW_KEYS.includes(k)) for (const x of Array.isArray(v) ? v : v ? [v] : []) q.append(k, x);
  return q.toString();
}

/** The ids of the list, in its order and with its filters (one page of up to 500 offers). */
export function listIds(listQuery: string): number[] {
  const sp: SearchParams = {};
  for (const [k, v] of new URLSearchParams(listQuery)) {
    const prev = sp[k];
    sp[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  const filters = parseOfferFilters(sp, 500);
  return listOffers(db(), { ...filters, offset: 0, limit: 500 }).rows.map((r) => r.id);
}

/** Previous and next offers of a detail opened from a list (redesign D4: J/K follow it). */
export function neighbours(
  offerId: number,
  listQuery: string,
): { prevHref: string | null; nextHref: string | null } {
  const ids = listIds(listQuery);
  const at = ids.indexOf(offerId);
  if (at < 0) return { prevHref: null, nextHref: null };
  const href = (id: number | undefined) => (id === undefined ? null : offerHref(id, listQuery));
  return { prevHref: href(ids[at - 1]), nextHref: href(ids[at + 1]) };
}
