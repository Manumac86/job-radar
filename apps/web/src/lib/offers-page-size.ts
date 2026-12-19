// Offers per page in the offers list (A-0074): the owner's choice, remembered on this device.

export const OFFERS_PAGE_SIZES = [10, 25, 50] as const;
export const OFFERS_PAGE_SIZE_COOKIE = "offers-per-page";

/** The size stored in the cookie when it is one the list offers, otherwise 10. */
export function offersPageSize(value: string | undefined): number {
  const n = Number(value);
  return (OFFERS_PAGE_SIZES as readonly number[]).includes(n) ? n : OFFERS_PAGE_SIZES[0];
}
