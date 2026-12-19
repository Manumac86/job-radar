// pnpm --filter @job-radar/worker backfill:eligibility — rescore offers scored before the
// current scoring version (work-eligibility D6). Local only: talks to 127.0.0.1.
import { openDatabase } from "@job-radar/db";
import { config } from "../src/config";
import { runBackfillCli } from "../src/scoring/backfill-cli";

await runBackfillCli({
  db: () => openDatabase(),
  workerUrl: `http://127.0.0.1:${config.port}`,
  print: (line) => console.log(line),
});
