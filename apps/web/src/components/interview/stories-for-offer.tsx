// Suggested stories for an offer (interview-story-bank D5), on the offer detail and in the
// interview prep sheet. The stories and answers are shown with the owner's own text, unchanged.
import {
  answersFor,
  bankHash,
  loadInterview,
  STORY_THEME_LABELS,
  type InterviewBank,
} from "@job-radar/core";
import { storySuggestionsFor, type Db } from "@job-radar/db";
import Link from "next/link";
import { profileDir } from "@/lib/profile";
import { SuggestStoriesButton } from "./suggest-button";

export function readStories(
  d: Db,
  offerId: number,
  title: string,
  loaded: InterviewBank = loadInterview(profileDir()).bank,
) {
  const bank = loaded;
  const hash = bankHash(bank.stories);
  const found = storySuggestionsFor(d, offerId, hash);
  const byId = new Map(bank.stories.map((s) => [s.id, s]));
  return {
    bank,
    stale: found?.stale ?? false,
    made: found !== null,
    items: (found?.row.items ?? []).flatMap((i) => {
      const story = byId.get(i.story_id);
      return story ? [{ ...i, story }] : [];
    }),
    answers: answersFor(bank.careerAnswers, title),
  };
}

/** One line for the fold's summary. */
export function storiesSummary(s: ReturnType<typeof readStories>): string {
  if (!s.bank.stories.length) return "Add stories in Settings to get suggestions";
  if (!s.made) return "Not suggested yet";
  return `${s.items.length} ${s.items.length === 1 ? "story" : "stories"}${s.stale ? " · out of date" : ""}`;
}

export function StoriesForOffer({
  offerId,
  data,
  showAnswers = true,
}: {
  offerId: number;
  data: ReturnType<typeof readStories>;
  showAnswers?: boolean;
}) {
  const { bank, items, stale, made, answers } = data;
  return (
    <div className="space-y-4 text-sm" data-testid="stories-for-offer">
      {!bank.stories.length ? (
        <p className="text-muted-foreground">
          Add stories in{" "}
          <Link href="/settings?tab=interview" className="underline">
            Settings → Interview
          </Link>{" "}
          to get suggestions.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {stale ? (
              <span className="text-warn" data-testid="stories-stale">
                Out of date: your stories or the score changed.
              </span>
            ) : null}
            <SuggestStoriesButton offerId={offerId} again={made} />
            <span className="text-xs text-muted-foreground">
              From your {bank.stories.length} {bank.stories.length === 1 ? "story" : "stories"}.
            </span>
          </div>
          {made && !items.length ? (
            <p className="text-muted-foreground">No story matched this offer.</p>
          ) : null}
          <ol className="space-y-3">
            {items.map((i) => (
              <li key={i.story_id} className="rounded-md border p-3" data-testid="suggested-story">
                <details>
                  <summary className="cursor-pointer">
                    <span className="font-medium">{i.story.title}</span>
                    <span className="text-muted-foreground"> · answers “{i.requirement}”</span>
                  </summary>
                  <dl className="mt-2 space-y-1">
                    {(["situation", "task", "action", "result"] as const).map((f) => (
                      <div key={f}>
                        <dt className="inline font-medium">{f[0]?.toUpperCase() + f.slice(1)}: </dt>
                        <dd className="inline">{i.story[f]}</dd>
                      </div>
                    ))}
                    <div className="text-xs text-muted-foreground">
                      {i.story.themes.map((t) => STORY_THEME_LABELS[t]).join(" · ")}
                    </div>
                  </dl>
                </details>
                <p className="mt-1 text-xs" data-testid="story-cv-line">
                  {i.cv_line ? (
                    <>
                      CV: <q>{i.cv_line}</q>
                    </>
                  ) : (
                    <span className="text-muted-foreground">No CV line found</span>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
      {showAnswers && answers.length ? (
        <div className="space-y-2" data-testid="career-answers">
          <p className="font-medium">Your career answers for this role</p>
          {answers.map((a) => (
            <div key={a.question}>
              <p className="font-medium">{a.question}</p>
              <p className="whitespace-pre-wrap text-muted-foreground">{a.answer}</p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
