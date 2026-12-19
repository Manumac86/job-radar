import type { CalibrationMarket, CalibrationRow } from "@job-radar/db";
import { Fragment } from "react";

const pct = (r: number) => `${Math.round(r * 100)}%`;
/** Applications in a market: those with a score on either side. */
const count = (m: CalibrationMarket) =>
  Math.max(
    m.previous.reduce((t, r) => t + r.applications, 0),
    m.current.reduce((t, r) => t + r.applications, 0),
  );

function Side({ rows }: { rows: CalibrationRow[] }) {
  return rows.map((r) => (
    <td key={r.band} className="py-1 text-right whitespace-nowrap tabular-nums">
      {r.applications ? (
        <>
          {r.screened}/{r.applications}{" "}
          <span className="text-muted-foreground">({pct(r.rate)})</span>
          <span className="block text-xs text-muted-foreground">{r.replied} replied</span>
        </>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
    </td>
  ));
}

/**
 * Score calibration (recruiter-lens-fit D5): screenings per score band, previous scoring
 * version against the current one, for all markets and each market.
 */
export function CalibrationPanel({
  markets,
  applications,
  withCurrent,
}: {
  markets: (CalibrationMarket & { label: string })[];
  applications: number;
  withCurrent: number;
}) {
  const bands = markets[0]?.previous.map((r) => r.band) ?? [];
  return (
    <div className="space-y-3" data-testid="calibration">
      <p className="text-sm text-muted-foreground">
        Screenings ÷ applications in each score band, with replies, for the score before the
        recruiter lens and the current one. A good score puts more screenings in the higher bands.
        {applications < 15 ? " Below 15 applications these are anecdotes, not patterns." : ""}
        {withCurrent === 0
          ? " The rescore has not reached your applications yet, so only the previous score is shown."
          : ""}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm max-md:[&_td:not(:first-child)]:pl-3 max-md:[&_th:not(:first-child)]:pl-3">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-medium">Market</th>
              <th className="py-1 font-medium">Score</th>
              {bands.map((b) => (
                <th key={b} className="py-1 text-right font-medium whitespace-nowrap">
                  {b}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {markets.map((m) => (
              <Fragment key={m.market}>
                <tr key={`${m.market}-p`} className="border-t">
                  <td className="py-1 font-medium" rowSpan={withCurrent ? 2 : 1}>
                    {m.label}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {count(m)} {count(m) === 1 ? "application" : "applications"}
                      {count(m) < 15 ? ", too few to judge" : ""}
                    </span>
                  </td>
                  <td className="py-1 text-muted-foreground">Previous</td>
                  <Side rows={m.previous} />
                </tr>
                {withCurrent ? (
                  <tr key={`${m.market}-c`}>
                    <td className="py-1 text-muted-foreground">Current</td>
                    <Side rows={m.current} />
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
