"use server";

import { appTimeZone } from "@job-radar/core/time";
import { weekOf } from "@job-radar/core/weekly";
import { adjustManualCount } from "@job-radar/db";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

/** Raises or lowers this week's posts or comments, never below zero (weekly-plan). */
export async function adjustWeekly(field: "posts" | "comments", by: 1 | -1) {
  if ((field !== "posts" && field !== "comments") || (by !== 1 && by !== -1))
    return { ok: false as const, error: "Invalid request" };
  const week = weekOf(new Date(), appTimeZone());
  const counts = adjustManualCount(db(), week.start, field, by);
  revalidatePath("/");
  return { ok: true as const, counts };
}
