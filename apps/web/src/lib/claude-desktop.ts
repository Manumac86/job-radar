// The Claude Desktop configuration for this install (mcp-server D6). Pure: it takes the
// environment, so it holds no secrets and is tested for both the macOS app and a checkout.
export interface ClaudeDesktopConfig {
  /** "docker": the web runs in a container, whose paths do not exist on the Mac. */
  mode: "app" | "source" | "docker";
  /** The JSON to merge into claude_desktop_config.json. */
  json: string;
}

type Env = Record<string, string | undefined>;

export function claudeDesktopConfig(
  env: Env,
  repoRoot: string,
  inContainer = false,
): ClaudeDesktopConfig {
  if (inContainer) return { mode: "docker", json: "" };
  const command = env["JOB_RADAR_MCP_COMMAND"];
  const entry = env["JOB_RADAR_MCP_ENTRY"];
  const dataDir = env["JOB_RADAR_DATA_DIR"];
  const server =
    command && entry
      ? {
          // The macOS app: its own Node (Electron as Node) runs the bundled server.
          command,
          args: [entry],
          env: {
            ELECTRON_RUN_AS_NODE: "1",
            ...(dataDir ? { JOB_RADAR_DATA_DIR: dataDir } : {}),
            ...(env["JOB_RADAR_ROOT"] ? { JOB_RADAR_ROOT: env["JOB_RADAR_ROOT"] } : {}),
            ...(env["JOB_RADAR_MIGRATIONS_DIR"]
              ? { JOB_RADAR_MIGRATIONS_DIR: env["JOB_RADAR_MIGRATIONS_DIR"] }
              : {}),
          },
        }
      : {
          // A source checkout: pnpm runs the server; --silent keeps stdout for the protocol.
          command: "pnpm",
          args: ["--silent", "--dir", repoRoot, "--filter", "@job-radar/worker", "mcp"],
          ...(dataDir ? { env: { JOB_RADAR_DATA_DIR: dataDir } } : {}),
        };
  return {
    mode: command && entry ? "app" : "source",
    json: JSON.stringify({ mcpServers: { "job-radar": server } }, null, 2),
  };
}
