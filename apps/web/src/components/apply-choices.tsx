"use client";

// Choices recorded on an application (apply-with-context D1, D3).
export const CONTACT_CHOICES = [
  ["none", "None"],
  ["recruiter", "Recruiter contacted"],
  ["hiring_manager", "Hiring manager contacted"],
  ["referral", "Referral"],
] as const;

export const REASON_CHOICES = [
  ["referral", "Referral"],
  ["contact_inside", "Contact inside"],
  ["deliberate_bet", "Deliberate bet"],
] as const;

/** A set of radio buttons with no default, so the answer is always a real choice. */
export function ChoiceGroup({
  legend,
  name,
  choices,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  choices: readonly (readonly [string, string])[];
  value: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map(([id, label]) => (
          <label
            key={id}
            className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="size-4 accent-primary"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
