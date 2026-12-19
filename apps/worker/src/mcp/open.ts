// Opens the owner's database for the MCP server without ever migrating it (mcp-server D2): the
// app owns the schema. A database the app has not created, or has not brought up to the
// bundled migrations, is refused with a message the owner can act on.
import { databasePath, migrationsDir, openDatabase, type Db } from "@job-radar/db";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const OPEN_APP_FIRST = "Open Job Radar once so it can set up or update its database.";

export function openDatabaseForMcp(
  path = databasePath(),
  migrations = migrationsDir(),
): { ok: true; db: Db } | { ok: false; error: string } {
  if (!existsSync(path))
    return { ok: false, error: `No Job Radar database at ${path}. ${OPEN_APP_FIRST}` };
  const journal = JSON.parse(readFileSync(join(migrations, "meta", "_journal.json"), "utf8")) as {
    entries: unknown[];
  };
  const db = openDatabase({ path, migrate: false });
  let applied: number;
  try {
    applied = (
      db.$client.prepare("select count(*) as n from __drizzle_migrations").get() as { n: number }
    ).n;
  } catch {
    applied = 0;
  }
  if (applied < journal.entries.length) {
    db.$client.close();
    return {
      ok: false,
      error: `The Job Radar database is older than this version. ${OPEN_APP_FIRST}`,
    };
  }
  return { ok: true, db };
}
