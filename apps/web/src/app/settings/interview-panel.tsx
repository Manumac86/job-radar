"use client";

// Settings → Interview (interview-story-bank D1): the owner's STAR stories, career answers and
// questions to ask, edited as a form or as YAML. The texts are always the owner's.
import {
  SHOW_FOR,
  STORY_THEMES,
  STORY_THEME_LABELS,
  type CareerAnswer,
  type InterviewBank,
  type Story,
  type StoryTheme,
} from "@job-radar/core/interview";
import { Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveInterviewBank, saveInterviewYaml } from "./interview-actions";

const SHOW_FOR_LABELS: Record<string, string> = {
  ic: "Individual-contributor roles",
  management: "Management roles",
  all: "All roles",
};

function storyId(title: string, taken: string[]): string {
  const base =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "story";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

const blankStory = (): Story => ({
  id: "",
  title: "",
  themes: [],
  situation: "",
  task: "",
  action: "",
  result: "",
  cv_line: null,
});

export function InterviewPanel({
  bank,
  text,
  errors,
}: {
  bank: InterviewBank;
  text: string;
  errors: string[];
}) {
  const [view, setView] = useState<"form" | "yaml">("form");
  const [stories, setStories] = useState<Story[]>(bank.stories);
  const [answers, setAnswers] = useState<CareerAnswer[]>(bank.careerAnswers);
  const [questions, setQuestions] = useState(bank.questions.join("\n"));
  const [yaml, setYaml] = useState(text);
  const [problems, setProblems] = useState<string[]>(errors);
  const [pending, start] = useTransition();

  const after = (r: Awaited<ReturnType<typeof saveInterviewYaml>>) => {
    if (!r.ok) {
      setProblems(r.errors);
      return void toast.error(r.error);
    }
    setProblems([]);
    // Both views show what was saved, so neither can overwrite the other.
    setYaml(r.text);
    setStories(r.bank.stories);
    setAnswers(r.bank.careerAnswers);
    setQuestions(r.bank.questions.join("\n"));
    toast.success(r.message);
  };
  const saveForm = () => {
    // New stories get an id from their title, unique among saved and just-assigned ids.
    const taken = stories.map((x) => x.id).filter(Boolean);
    const withIds = stories.map((s) => {
      if (s.id) return s;
      const id = storyId(s.title, taken);
      taken.push(id);
      return { ...s, id };
    });
    start(async () =>
      after(
        await saveInterviewBank({
          stories: withIds.map((s) => ({
            ...s,
            cv_line: s.cv_line?.trim() ? s.cv_line.trim() : null,
          })),
          careerAnswers: answers,
          questions: questions.split("\n"),
        }),
      ),
    );
  };
  const setStory = (i: number, patch: Partial<Story>) =>
    setStories((all) => all.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const setAnswer = (i: number, patch: Partial<CareerAnswer>) =>
    setAnswers((all) => all.map((a, k) => (k === i ? { ...a, ...patch } : a)));

  return (
    <div className="space-y-4" data-testid="interview-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-prose text-sm text-muted-foreground">
          Your stories go to the model only to choose which ones fit an offer, like your CV does.
          Describe people by their role, not by name. Job Radar never writes or rewrites them.
        </p>
        <div className="flex gap-1" role="radiogroup" aria-label="View">
          {(["form", "yaml"] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={view === v ? "default" : "outline"}
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
            >
              {v === "form" ? "Form" : "YAML"}
            </Button>
          ))}
        </div>
      </div>
      {problems.length ? (
        <ul
          role="alert"
          className="list-disc rounded-md border border-bad/40 p-3 pl-8 text-sm text-bad"
        >
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}

      {view === "yaml" ? (
        <div className="space-y-2">
          <Label htmlFor="interview-yaml">interview.yaml</Label>
          <Textarea
            id="interview-yaml"
            rows={24}
            className="font-mono text-xs"
            value={yaml}
            onChange={(e) => setYaml(e.target.value)}
          />
          <Button
            disabled={pending}
            onClick={() => start(async () => after(await saveInterviewYaml(yaml)))}
          >
            Save YAML
          </Button>
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Stories ({stories.length})</CardTitle>
              <CardDescription>
                About ten STAR stories. Each one can name the CV line it backs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {stories.map((s, i) => (
                <fieldset key={i} className="space-y-2 rounded-md border p-3" data-testid="story">
                  <legend className="px-1 text-sm font-medium">{s.title || "New story"}</legend>
                  <div className="grid gap-1">
                    <Label htmlFor={`story-${i}-title`}>Title</Label>
                    <Input
                      id={`story-${i}-title`}
                      value={s.title}
                      onChange={(e) => setStory(i, { title: e.target.value })}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1" role="group" aria-label="Themes">
                    {STORY_THEMES.map((t: StoryTheme) => (
                      <label key={t} className="flex items-center gap-1.5 text-sm">
                        <input
                          type="checkbox"
                          className="size-4 accent-primary"
                          checked={s.themes.includes(t)}
                          onChange={(e) =>
                            setStory(i, {
                              themes: e.target.checked
                                ? [...s.themes, t]
                                : s.themes.filter((x) => x !== t),
                            })
                          }
                        />
                        {STORY_THEME_LABELS[t]}
                      </label>
                    ))}
                  </div>
                  {(["situation", "task", "action", "result"] as const).map((f) => (
                    <div key={f} className="grid gap-1">
                      <Label htmlFor={`story-${i}-${f}`}>{f[0]?.toUpperCase() + f.slice(1)}</Label>
                      <Textarea
                        id={`story-${i}-${f}`}
                        rows={2}
                        value={s[f]}
                        onChange={(e) => setStory(i, { [f]: e.target.value })}
                      />
                    </div>
                  ))}
                  <div className="grid gap-1">
                    <Label htmlFor={`story-${i}-cv`}>CV line it backs (optional)</Label>
                    <Input
                      id={`story-${i}-cv`}
                      value={s.cv_line ?? ""}
                      onChange={(e) => setStory(i, { cv_line: e.target.value })}
                    />
                    {!s.cv_line?.trim() ? (
                      <p className="text-xs text-muted-foreground">Not linked to the CV</p>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setStories((all) => all.filter((_, k) => k !== i))}
                  >
                    <Trash2 className="size-3.5" /> Remove story
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStories((all) => [...all, blankStory()])}
              >
                <Plus className="size-3.5" /> Add story
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Career answers ({answers.length})</CardTitle>
              <CardDescription>
                Your settled answers to the hard career questions, shown on offers of the matching
                level.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {answers.map((a, i) => (
                <fieldset
                  key={i}
                  className="space-y-2 rounded-md border p-3"
                  data-testid="career-answer"
                >
                  <div className="grid gap-1">
                    <Label htmlFor={`answer-${i}-q`}>Question</Label>
                    <Input
                      id={`answer-${i}-q`}
                      value={a.question}
                      onChange={(e) => setAnswer(i, { question: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`answer-${i}-a`}>Answer</Label>
                    <Textarea
                      id={`answer-${i}-a`}
                      rows={3}
                      value={a.answer}
                      onChange={(e) => setAnswer(i, { answer: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`answer-${i}-for`}>Show for</Label>
                    <select
                      id={`answer-${i}-for`}
                      value={a.show_for}
                      onChange={(e) =>
                        setAnswer(i, { show_for: e.target.value as CareerAnswer["show_for"] })
                      }
                      className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
                    >
                      {SHOW_FOR.map((v) => (
                        <option key={v} value={v}>
                          {SHOW_FOR_LABELS[v]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAnswers((all) => all.filter((_, k) => k !== i))}
                  >
                    <Trash2 className="size-3.5" /> Remove answer
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setAnswers((all) => [...all, { question: "", answer: "", show_for: "all" }])
                }
              >
                <Plus className="size-3.5" /> Add career answer
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Questions to ask</CardTitle>
              <CardDescription>One per line; shown in every interview prep sheet.</CardDescription>
            </CardHeader>
            <CardContent>
              <Label htmlFor="interview-questions" className="sr-only">
                Questions to ask
              </Label>
              <Textarea
                id="interview-questions"
                rows={5}
                value={questions}
                onChange={(e) => setQuestions(e.target.value)}
              />
            </CardContent>
          </Card>

          <Button disabled={pending} onClick={saveForm}>
            Save interview material
          </Button>
        </>
      )}
    </div>
  );
}
