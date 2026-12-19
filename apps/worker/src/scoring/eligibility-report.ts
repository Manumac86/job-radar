// `pnpm --filter worker report:eligibility` (work-eligibility D6): applications by market ×
// eligibility, with capped counts and replies. Read-only; the output is the owner's own data,
// so it is printed, never written to the repository.
import {
  ELIGIBILITY_LABELS,
  marketLabel,
  type EligibilityStatus,
  type Market,
} from "@job-radar/core";
import type { EligibilityReportRow } from "@job-radar/db";

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : "—");

export function formatEligibilityReport(
  rows: EligibilityReportRow[],
  homeCountry: string | null,
): string {
  if (!rows.length) return "No applications yet.";
  const header = [
    "Market",
    "Eligibility",
    "Applications",
    "Capped (right to work)",
    "Replies",
    "Reply rate",
    "Interviews",
  ];
  const body = rows.map((r) => [
    marketLabel(r.market as Market, homeCountry),
    r.eligibility === "unknown"
      ? "Not checked yet"
      : ELIGIBILITY_LABELS[r.eligibility as EligibilityStatus],
    String(r.applications),
    String(r.capped),
    String(r.replied),
    pct(r.replied, r.applications),
    String(r.interviewed),
  ]);
  const total = rows.reduce(
    (t, r) => ({
      applications: t.applications + r.applications,
      capped: t.capped + r.capped,
      replied: t.replied + r.replied,
      interviewed: t.interviewed + r.interviewed,
    }),
    { applications: 0, capped: 0, replied: 0, interviewed: 0 },
  );
  body.push([
    "All",
    "",
    String(total.applications),
    String(total.capped),
    String(total.replied),
    pct(total.replied, total.applications),
    String(total.interviewed),
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...body.map((row) => (row[i] ?? "").length)),
  );
  const line = (cells: string[]) =>
    cells
      .map((c, i) => (i < 2 ? c.padEnd(widths[i] ?? 0) : c.padStart(widths[i] ?? 0)))
      .join("  ")
      .trimEnd();
  return [line(header), widths.map((w) => "-".repeat(w)).join("  "), ...body.map(line)].join("\n");
}
