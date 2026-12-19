"use server";

// The owner's interview material (interview-story-bank D1): saved to interview.yaml only when
// every entry is valid, so a save never drops a story. Job Radar never writes these texts.
import {
  interviewYaml,
  loadInterview,
  saveInterviewText,
  type InterviewBank,
} from "@job-radar/core";
import { revalidatePath } from "next/cache";
import { profileDir } from "@/lib/profile";
import { workerFetch } from "@/lib/worker";

export type InterviewSaveResult =
  | { ok: true; message: string; text: string; bank: InterviewBank }
  | { ok: false; error: string; errors: string[] };

async function done(text: string, bank: InterviewBank): Promise<InterviewSaveResult> {
  // The worker reloads the profile so new suggestions use the new bank.
  await workerFetch("/profile/reload", { method: "POST" });
  revalidatePath("/settings");
  revalidatePath("/offers");
  revalidatePath("/pipeline");
  return { ok: true, message: "Interview material saved", text, bank };
}

export async function saveInterviewYaml(text: string): Promise<InterviewSaveResult> {
  if (typeof text !== "string" || text.length > 200_000)
    return { ok: false, error: "Too long", errors: [] };
  const r = saveInterviewText(profileDir(), text);
  if (!r.ok) return { ok: false, error: "Not saved: fix these fields first", errors: r.errors };
  return done(text, r.load.bank);
}

export async function saveInterviewBank(bank: InterviewBank): Promise<InterviewSaveResult> {
  // The form holds only the entries that loaded: saving it over a file with invalid entries would
  // drop them, so those are fixed in the YAML view first (review of A-0062).
  const onDisk = loadInterview(profileDir());
  if (onDisk.errors.length)
    return {
      ok: false,
      error: "Fix these entries in the YAML view first; saving the form would drop them",
      errors: onDisk.errors,
    };
  const text = interviewYaml({
    stories: bank.stories ?? [],
    careerAnswers: bank.careerAnswers ?? [],
    questions: (bank.questions ?? []).map((q) => q.trim()).filter(Boolean),
  });
  return saveInterviewYaml(text);
}
