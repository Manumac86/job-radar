"use server";

import { revalidatePath } from "next/cache";
import { workerFetch } from "@/lib/worker";

/** "Suggest" and "Suggest again": one call in the drafts cap (interview-story-bank D3). */
export async function requestStories(
  offerId: number,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  if (!Number.isInteger(offerId)) return { ok: false, error: "Invalid request" };
  const r = await workerFetch<{ suggestions: unknown[] | null }>(`/offers/${offerId}/stories`, {
    method: "POST",
  });
  revalidatePath(`/offers/${offerId}`);
  revalidatePath("/pipeline");
  if (!r.ok) return { ok: false, error: r.error };
  const n = r.data.suggestions?.length ?? 0;
  return {
    ok: true,
    message:
      r.data.suggestions === null
        ? "Add stories first"
        : `${n} ${n === 1 ? "story" : "stories"} suggested`,
  };
}
