import { defineConfig } from "vitest/config";

// The guard tests start a local server and a browser context in a hook; on a busy machine that
// can take longer than the defaults. The limits only stop a hung test.
export default defineConfig({ test: { testTimeout: 30_000, hookTimeout: 60_000 } });
