import { defineConfig } from "vitest/config";

// Worker tests are written in Madrid time; the app time zone is configurable, so pin it here
// to keep the tests independent of the machine's zone. Some tests spawn scripts or build whole
// databases, which can take longer than the 5 s default on a busy machine.
export default defineConfig({
  test: { env: { JOB_RADAR_TIMEZONE: "Europe/Madrid" }, testTimeout: 30_000 },
});
