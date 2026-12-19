"use server";

import { cookies } from "next/headers";
import { OFFERS_PAGE_SIZE_COOKIE, offersPageSize } from "@/lib/offers-page-size";

/** Remembers how many offers a page shows, on this device, for a year (A-0074). */
export async function setOffersPageSize(size: number): Promise<void> {
  (await cookies()).set(OFFERS_PAGE_SIZE_COOKIE, String(offersPageSize(String(size))), {
    path: "/",
    sameSite: "lax",
    maxAge: 365 * 86_400,
  });
}
