import { describe, expect, it } from "vitest";
import { claudeDesktopConfig } from "../claude-desktop";

describe("Claude Desktop configuration (mcp-server D6)", () => {
  it("runs the server bundled in the macOS app with the app's data folder", () => {
    const c = claudeDesktopConfig(
      {
        JOB_RADAR_MCP_COMMAND: "/Applications/Job Radar.app/Contents/MacOS/Job Radar",
        JOB_RADAR_MCP_ENTRY: "/Applications/Job Radar.app/Contents/Resources/worker/mcp.mjs",
        JOB_RADAR_DATA_DIR: "/Users/me/Library/Application Support/Job Radar/data",
        JOB_RADAR_ROOT: "/Applications/Job Radar.app/Contents/Resources/worker",
        JOB_RADAR_MIGRATIONS_DIR: "/Applications/Job Radar.app/Contents/Resources/drizzle",
        JOB_RADAR_SECRETS_DIR: "/Users/me/Library/Application Support/Job Radar/secrets",
        WORKER_URL: "http://127.0.0.1:4300",
      },
      "/unused",
    );
    expect(c.mode).toBe("app");
    expect(JSON.parse(c.json)).toEqual({
      mcpServers: {
        "job-radar": {
          command: "/Applications/Job Radar.app/Contents/MacOS/Job Radar",
          args: ["/Applications/Job Radar.app/Contents/Resources/worker/mcp.mjs"],
          env: {
            ELECTRON_RUN_AS_NODE: "1",
            JOB_RADAR_DATA_DIR: "/Users/me/Library/Application Support/Job Radar/data",
            JOB_RADAR_ROOT: "/Applications/Job Radar.app/Contents/Resources/worker",
            JOB_RADAR_MIGRATIONS_DIR: "/Applications/Job Radar.app/Contents/Resources/drizzle",
          },
        },
      },
    });
    expect(c.json).not.toMatch(/secrets|SECRETS|WORKER_URL/);
  });

  it("gives no snippet inside a Docker container, whose paths the Mac does not have", () => {
    expect(claudeDesktopConfig({ JOB_RADAR_DATA_DIR: "/app/data" }, "/app", true)).toEqual({
      mode: "docker",
      json: "",
    });
  });

  it("runs pnpm in a source checkout, silent so stdout stays the protocol", () => {
    const c = claudeDesktopConfig({}, "/code/job-radar");
    expect(c.mode).toBe("source");
    expect(JSON.parse(c.json).mcpServers["job-radar"]).toEqual({
      command: "pnpm",
      args: ["--silent", "--dir", "/code/job-radar", "--filter", "@job-radar/worker", "mcp"],
    });
  });
});
