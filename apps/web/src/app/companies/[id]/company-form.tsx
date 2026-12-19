"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ATS_LABELS, ROUTE_LABELS, STATUS_LABELS, TO_CONFIRM } from "@/lib/company-labels";
import { boardFromCareersUrl } from "@job-radar/core/companies";
import { saveCompany } from "../actions";

export interface CompanyFormValues {
  website: string | null;
  careersUrl: string | null;
  ats: string | null;
  atsSlug: string | null;
  pollBoard: boolean;
  hqCountry: string | null;
  hqCity: string | null;
  sector: string | null;
  size: string | null;
  workMode: string | null;
  fit: number | null;
  fitReason: string | null;
  hiringRoute: string | null;
  remoteFromHome: string | null;
  sponsorship: string | null;
  relocation: string | null;
  hiringEvidence: Record<string, string>;
  note: string | null;
  market: string | null;
  targetStatus: string | null;
}

/** A select whose empty choice reads "to confirm" or "not set" (target-companies D2). */
function Choice({
  id,
  label,
  value,
  onChange,
  choices,
  empty,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  choices: [string, string][];
  empty: string;
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
      >
        <option value="">{empty}</option>
        {choices.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function Text({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

const YN: [string, string][] = [
  ["yes", "Yes"],
  ["no", "No"],
];

export function CompanyForm({
  id,
  initial,
  markets,
  homeCountry,
}: {
  id: number;
  initial: CompanyFormValues;
  markets: [string, string][];
  homeCountry: string;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set =
    <K extends keyof CompanyFormValues>(k: K) =>
    (x: CompanyFormValues[K]) =>
      setV((p) => ({ ...p, [k]: x }));
  const evidence = (field: string) => (
    <Input
      aria-label={`Evidence: ${field}`}
      placeholder="Quote or link"
      value={v.hiringEvidence[field] ?? ""}
      onChange={(e) =>
        setV((p) => ({ ...p, hiringEvidence: { ...p.hiringEvidence, [field]: e.target.value } }))
      }
      className="mt-1"
    />
  );
  return (
    <form
      aria-label="Company"
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveCompany(id, v);
          if (!r.ok) return void toast.error(r.error);
          toast.success(r.message ?? "Saved");
          router.refresh();
        });
      }}
    >
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Target</legend>
        <Choice
          id="c-status"
          label="Status"
          value={v.targetStatus}
          onChange={set("targetStatus")}
          choices={Object.entries(STATUS_LABELS)}
          empty="Not a target"
        />
        <Choice
          id="c-market"
          label="Market"
          value={v.market}
          onChange={set("market")}
          choices={markets}
          empty="Not set"
        />
        <div className="grid gap-1">
          <Label htmlFor="c-fit">Fit (1 to 5)</Label>
          <Input
            id="c-fit"
            type="number"
            min={1}
            max={5}
            value={v.fit ?? ""}
            onChange={(e) => set("fit")(e.target.value ? Number(e.target.value) : null)}
          />
        </div>
        <div className="grid gap-1 sm:col-span-3">
          <Label htmlFor="c-fit-reason">Why it fits</Label>
          <Input
            id="c-fit-reason"
            value={v.fitReason ?? ""}
            onChange={(e) => set("fitReason")(e.target.value)}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Hiring from {homeCountry}</legend>
        <div>
          <Choice
            id="c-route"
            label="How it hires there"
            value={v.hiringRoute}
            onChange={set("hiringRoute")}
            choices={Object.entries(ROUTE_LABELS)}
            empty={TO_CONFIRM}
          />
          {evidence("hiringRoute")}
        </div>
        <div>
          <Choice
            id="c-remote"
            label={`Hires remotely from ${homeCountry}`}
            value={v.remoteFromHome}
            onChange={set("remoteFromHome")}
            choices={YN}
            empty={TO_CONFIRM}
          />
          {evidence("remoteFromHome")}
        </div>
        <div>
          <Choice
            id="c-sponsor"
            label="Visa sponsorship"
            value={v.sponsorship}
            onChange={set("sponsorship")}
            choices={YN}
            empty={TO_CONFIRM}
          />
          {evidence("sponsorship")}
        </div>
        <div>
          <Choice
            id="c-reloc"
            label="Relocation support"
            value={v.relocation}
            onChange={set("relocation")}
            choices={YN}
            empty={TO_CONFIRM}
          />
          {evidence("relocation")}
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">About the company</legend>
        <Text id="c-website" label="Website" value={v.website} onChange={set("website")} />
        <Text
          id="c-careers"
          label="Careers page"
          value={v.careersUrl}
          onChange={(url) =>
            setV((p) => {
              // A known board URL fills the ATS and slug (ats-target-companies D3), unless the
              // owner set them by hand.
              const before = boardFromCareersUrl(p.careersUrl ?? "");
              const auto =
                (!p.atsSlug && (!p.ats || p.ats === "unknown")) ||
                (before !== null && before.ats === p.ats && before.slug === p.atsSlug);
              const board = auto ? boardFromCareersUrl(url ?? "") : null;
              return board
                ? { ...p, careersUrl: url, ats: board.ats, atsSlug: board.slug }
                : { ...p, careersUrl: url };
            })
          }
        />
        <Choice
          id="c-ats"
          label="ATS"
          value={v.ats}
          onChange={set("ats")}
          choices={Object.entries(ATS_LABELS)}
          empty="Not set"
        />
        <Text id="c-slug" label="ATS board slug" value={v.atsSlug} onChange={set("atsSlug")} />
        <label className="flex items-center gap-2 self-end pb-2 text-sm sm:col-span-3">
          <input
            type="checkbox"
            checked={v.pollBoard}
            onChange={(e) => set("pollBoard")(e.target.checked)}
            className="size-4 accent-primary"
          />
          Read this board on every ATS run
        </label>
        <Text id="c-country" label="HQ country" value={v.hqCountry} onChange={set("hqCountry")} />
        <Text id="c-city" label="HQ city" value={v.hqCity} onChange={set("hqCity")} />
        <Text id="c-sector" label="Sector" value={v.sector} onChange={set("sector")} />
        <Text
          id="c-size"
          label="Size"
          value={v.size}
          onChange={set("size")}
          placeholder="e.g. 50-200"
        />
        <Text
          id="c-mode"
          label="Work mode"
          value={v.workMode}
          onChange={set("workMode")}
          placeholder="e.g. remote-first"
        />
        <div className="grid gap-1 sm:col-span-3">
          <Label htmlFor="c-note">Note</Label>
          <Textarea
            id="c-note"
            rows={3}
            value={v.note ?? ""}
            onChange={(e) => set("note")(e.target.value)}
          />
        </div>
      </fieldset>
      <Button type="submit" disabled={pending}>
        Save company
      </Button>
    </form>
  );
}
