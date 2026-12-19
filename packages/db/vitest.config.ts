import { defineConfig } from "vitest/config";

// Migration and backup tests build whole databases or start child processes, which can take
// longer than the 5 s default on a busy machine; the limit only stops a hung test.
export default defineConfig({ test: { testTimeout: 30_000 } });
