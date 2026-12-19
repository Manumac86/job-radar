import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests only; UI tests under tests/ run with Playwright (pnpm test:ui). Components are
// rendered to static HTML, so TSX is compiled here (tsconfig keeps "preserve" for Next).
export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.test.ts"] },
});
