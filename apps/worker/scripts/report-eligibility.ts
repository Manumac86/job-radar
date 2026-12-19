// pnpm --filter @job-radar/worker report:eligibility — prints applications by market and
// eligibility from the local database. Read-only; nothing is written anywhere.
import { homeCountryOf, loadProfile } from "@job-radar/core";
import { eligibilityReport, openDatabase } from "@job-radar/db";
import { config } from "../src/config";
import { formatEligibilityReport } from "../src/scoring/eligibility-report";

const profile = loadProfile(config.profileDir);
const home = profile.ok ? homeCountryOf(profile.profile.preferences.owner.base_location) : null;
console.log(formatEligibilityReport(eligibilityReport(openDatabase()), home));
