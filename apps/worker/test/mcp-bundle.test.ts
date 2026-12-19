import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "@job-radar/db";
import { describe, expect, it } from "vitest";
import { bundleMcp } from "../scripts/bundle";

const repo = join(import.meta.dirname, "..", "..", "..");

/** TCP and UDP sockets a process listens on, from lsof (macOS and Linux). */
function listening(pid: number): string {
  try {
    return execFileSync("lsof", ["-a", "-p", String(pid), "-i", "-P", "-n"], { encoding: "utf8" });
  } catch {
    return ""; // lsof exits 1 when the process has no network files
  }
}

describe("bundled MCP server (mcp-server 2.5)", () => {
  it("answers over stdio with app-style paths and opens no port", async () => {
    const out = await bundleMcp();
    const dir = mkdtempSync(join(tmpdir(), "job-radar-mcp-bundle-"));
    openDatabase({ path: join(dir, "data", "db", "radar.sqlite") }).$client.close();
    const child = spawn(process.execPath, [out], {
      cwd: dir,
      env: {
        PATH: process.env["PATH"],
        HOME: dir,
        JOB_RADAR_DATA_DIR: join(dir, "data"),
        JOB_RADAR_ROOT: dir,
        JOB_RADAR_MIGRATIONS_DIR: join(repo, "packages", "db", "drizzle"),
      },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    child.stdout.on("data", (d: Buffer) => (stdout += d.toString()));
    const send = (msg: unknown) => child.stdin.write(`${JSON.stringify(msg)}\n`);
    const waitFor = async (id: number) => {
      for (let i = 0; i < 80; i++) {
        const line = stdout.split("\n").find((l) => l.includes(`"id":${id}`));
        if (line) return JSON.parse(line) as { result?: { tools?: { name: string }[] } };
        await new Promise((r) => setTimeout(r, 100));
      }
      throw new Error(`no answer for ${id}: ${stdout}`);
    };
    try {
      send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "test", version: "1" },
        },
      });
      await waitFor(1);
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      const tools = await waitFor(2);
      expect(tools.result?.tools?.map((t) => t.name)).toContain("search_offers");
      // Every stdout line is protocol: nothing else is printed there.
      for (const line of stdout.split("\n").filter(Boolean))
        expect(JSON.parse(line)).toMatchObject({ jsonrpc: "2.0" });
      expect(listening(child.pid!)).not.toMatch(/LISTEN|UDP/);
    } finally {
      child.kill("SIGTERM");
    }
  }, 60_000);
});
