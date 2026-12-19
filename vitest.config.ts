import { defineConfig } from "vitest/config";

// Root script tests (pnpm test:root). Several start git or eslint as child processes, which can
// take longer than the 5 s default on a busy machine; the limit only stops a hung test.
export default defineConfig({ test: { testTimeout: 30_000 } });
