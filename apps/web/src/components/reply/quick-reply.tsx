"use client";

// Recruiter quick reply (pay-and-quick-reply D2–D5): tick what the recruiter asked, and the reply
// is filled from your profile in the browser. No model, nothing stored, nothing sent.
import {
  PAY_SCENARIOS,
  PAY_SCENARIO_LABELS,
  REPLY_QUESTIONS,
  REPLY_QUESTION_LABELS,
  quickReply,
  type PayRange,
  type PayScenario,
  type ReplyFacts,
  type ReplyLanguage,
  type ReplyQuestion,
} from "@job-radar/core/reply";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { copyText } from "@/lib/clipboard";

export interface QuickReplyProps {
  pay: Partial<Record<PayScenario, PayRange>>;
  facts: ReplyFacts;
  cvVariant: string | null;
  contract: boolean;
  /** The scenario for an employee role, from the offer's market and location (D3). */
  employeeScenario: PayScenario;
  language: ReplyLanguage;
}

export function QuickReply(props: QuickReplyProps) {
  const [asked, setAsked] = useState<ReplyQuestion[]>(["location", "pay", "start"]);
  const [contract, setContract] = useState(props.contract);
  const [scenario, setScenario] = useState<PayScenario | null>(null);
  const [language, setLanguage] = useState(props.language);
  // Contract always uses the freelance day rate; otherwise the owner's pick or the offer's.
  const chosen: PayScenario = contract ? "freelance_day" : (scenario ?? props.employeeScenario);
  const text = quickReply({
    questions: asked,
    language,
    scenario: chosen,
    pay: props.pay,
    facts: props.facts,
    cvVariant: props.cvVariant,
  });
  return (
    <div className="space-y-3 text-sm" data-testid="quick-reply">
      <fieldset>
        <legend className="mb-1 font-medium">What did they ask?</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {REPLY_QUESTIONS.map((q) => (
            <label key={q} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={asked.includes(q)}
                onChange={(e) =>
                  setAsked((a) => (e.target.checked ? [...a, q] : a.filter((x) => x !== q)))
                }
              />
              {REPLY_QUESTION_LABELS[q]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <Label htmlFor="reply-kind">Role</Label>
          <select
            id="reply-kind"
            value={contract ? "contract" : "employee"}
            onChange={(e) => setContract(e.target.value === "contract")}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value="employee">Employee</option>
            <option value="contract">Contract</option>
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="reply-scenario">Pay scenario</Label>
          <select
            id="reply-scenario"
            value={chosen}
            disabled={contract}
            onChange={(e) => setScenario(e.target.value as PayScenario)}
            className="h-9 rounded-md border bg-background px-2"
          >
            {PAY_SCENARIOS.filter((s) => (contract ? true : s !== "freelance_day")).map((s) => (
              <option key={s} value={s}>
                {PAY_SCENARIO_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="reply-language">Language</Label>
          <select
            id="reply-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as ReplyLanguage)}
            className="h-9 rounded-md border bg-background px-2"
          >
            <option value="en">English</option>
            <option value="es">Spanish</option>
          </select>
        </div>
      </div>
      {/* The CV to send with the reply: the variant recommended for the offer, if any. */}
      <p className="text-sm" data-testid="quick-reply-attach">
        Attach: <span className="font-medium">{props.cvVariant ?? "your CV"}</span>
      </p>
      <Label htmlFor="reply-text" className="sr-only">
        Reply
      </Label>
      <Textarea id="reply-text" readOnly rows={9} value={text} data-testid="quick-reply-text" />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void copyText(text, "Reply copied")}>
          Copy reply
        </Button>
        <span className="text-xs text-muted-foreground">
          Filled from Settings → Preferences → Pay and quick reply. Replace [NAME] and any [TO FILL]
          before you send it yourself.
        </span>
      </div>
    </div>
  );
}
