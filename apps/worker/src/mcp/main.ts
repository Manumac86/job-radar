// `pnpm --filter @job-radar/worker mcp`, or `mcp.mjs` in the macOS app: Job Radar's MCP server
// for Claude Desktop over stdio (mcp-server spec). stdout carries the protocol, so anything
// else goes to stderr. It opens no port.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "../config";
import { openDatabaseForMcp } from "./open";
import { createJobRadarMcp } from "./server";

const opened = openDatabaseForMcp();
if (!opened.ok) {
  process.stderr.write(`Job Radar MCP: ${opened.error}\n`);
  process.exit(1);
}
const server = createJobRadarMcp({
  db: opened.db,
  profileDir: config.profileDir,
  version: process.env["JOB_RADAR_VERSION"],
});
await server.connect(new StdioServerTransport());
process.stderr.write("Job Radar MCP: ready\n");
