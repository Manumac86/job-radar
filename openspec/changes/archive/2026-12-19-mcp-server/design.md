# Design

## Context

- The web app's actions call `@job-radar/db` directly, and ask the worker over 127.0.0.1 for side effects that belong to it:
  - shortlist calls `setTriage`, then the worker researches the company;
  - dismiss calls `setTriage` with reasons, then `/learning/feedback-added`;
  - mark as applied calls `createApplication`;
  - moving a stage calls `moveStage`, then `/applications/:id/stage-changed` for interview prep.
- The macOS app runs the worker as `Job Radar.app` with `ELECTRON_RUN_AS_NODE=1` on a bundled `worker.mjs`. It sets `JOB_RADAR_DATA_DIR`, `JOB_RADAR_ROOT` and `JOB_RADAR_MIGRATIONS_DIR`, and loads `better-sqlite3` built for Electron.
- SQLite runs in WAL mode with a 5-second busy timeout, so a second process can read and write safely.
- The scoring prompt already wraps offer text with `wrapUntrusted`.

## Goals / Non-Goals

**Goals:**
- Claude Desktop reads and acts on Job Radar with the same rules as the app.
- Setup is a copy and paste, for the macOS app and for a source checkout.

**Non-Goals:**
- HTTP or remote transports, or access from the phone.
- Tools that spend LLM calls: drafts, rescoring, research.
- Editing the profile or Settings.

## Decisions

### D1. A stdio entry point in the worker package

- `apps/worker/src/mcp/` holds the server, built with `@modelcontextprotocol/sdk` over `StdioServerTransport`.
- `scripts/bundle.ts` builds a second file, `mcp.mjs`, next to `worker.mjs`. The desktop build stages it in `resources/worker/`.
- Logs go to stderr only, because stdout carries the protocol.
- Alternative considered: a separate package. Rejected, because the worker already has the database, the core and the Electron-compatible native module bundling.
- Alternative considered: an HTTP MCP endpoint on the worker. Rejected, because it would add a network surface, and the project rule is no new ports.

### D2. Direct database access, worker for its own side effects

- The server opens the database with `migrate: false`.
- If the newest migration in the bundled journal is not applied, it exits with "Open Job Radar once so it can update its database". It never migrates on its own, because the app owns the schema.
- Actions reuse the same db functions as the web actions.
- Actions only write to the database. They do not call the worker routes the web calls after the same action, because each of those starts a model call, which the spec forbids from a tool:
  - company research after a shortlist;
  - learning after a dismissal;
  - interview prep after a move to an interview stage.

  Research and prep stay one click away in the app. Pending dismissals are counted, so learning runs on the next dismissal from the app, or with "Learn now". The tool descriptions say this.
- The rules shared by the web action and the tool move into `@job-radar/db` or `@job-radar/core` where they live only in the web today: dismiss-reason cleaning and the summary, and the CV-sent lookup. Both callers use them.
- Mark as applied takes the same inputs as the app's dialog. When A-0050 adds the required fields (CV sent, contact), the tool requires them too, through the same shared validation.

### D3. Tools

| Tool | Kind | Inputs |
|---|---|---|
| `search_offers` | read | `query?`, `score_class?`, `eligibility?`, `state?`, `include_applied?`, `include_not_eligible?`, `limit` (≤ 50) |
| `get_offer` | read | `offer_id` |
| `get_pipeline` | read | — |
| `get_response_patterns` | read | — |
| `shortlist_offer` | action | `offer_id` |
| `dismiss_offer` | action | `offer_id`, `reasons` (the app's reason ids), `note?`, `learn` (default true) |
| `add_note` | action | `offer_id`, `text` (≤ 2,000 characters) |
| `move_application` | action | `application_id`, `stage` (a stage key), `note?` |
| `mark_applied` | action | `offer_id`, `contact`, `cv_id?`, `reason?` (the same answers as Mark as applied, A-0070) |

- Every input schema is zod, strict.
- Every output is JSON text.
- Each tool's description says it records in Job Radar only and never applies on the company's site.
- Actions carry MCP annotations: read tools `readOnlyHint`; actions `destructiveHint: false` and `idempotentHint` where it applies.

### D4. Output limits and untrusted text

- A description excerpt is at most 4,000 characters.
- Lists return at most 50 items.
- Description, eligibility quotes and must-have evidence are wrapped with `wrapUntrusted`.
- People are mapped to `{ name, role }` before leaving the db layer. A test checks that no email, phone or URL appears in any tool output for a fictional person who has all three.

### D5. Attribution

- Every action records `data.via = "claude-desktop"` on the timeline event it creates: the triage, stage, application or note event the db function already writes, which gains an optional `via`.
- The timeline shows "via Claude Desktop" next to such events. No new column is needed.

### D6. Setup snippet

- Settings → General → **Claude Desktop** shows the JSON for `claude_desktop_config.json`, with a Copy button.
- In the macOS app:
  - `command` is the app's executable (`process.execPath` of the running app);
  - `args` is the bundled `mcp.mjs`;
  - `env` sets `ELECTRON_RUN_AS_NODE=1`, `JOB_RADAR_DATA_DIR`, `JOB_RADAR_ROOT` and `JOB_RADAR_MIGRATIONS_DIR`.
- From source: `command` is `pnpm`, with `args` `--dir <repo> --filter @job-radar/worker mcp`, and `JOB_RADAR_DATA_DIR` when it is set.
- The web reads these paths from the environment the desktop runtime already passes. No path is hardcoded, and the snippet holds no secrets.

## Risks / Trade-offs

- [Claude Desktop acts on a prompt injection in an offer.] → Offer text is wrapped as untrusted. Actions only change Job Radar's own data, and each one is visible in the timeline, which makes it easy to undo.
- [Claude Desktop sends Job Radar data to Anthropic.] → That is the point of the feature, and the owner asked for it. People are reduced to name and role, and secrets are never exposed.
- [Version skew between the app and the MCP bundle.] → Both ship in the same app bundle. The migration check refuses a database it does not know.
- [Two processes writing.] → WAL and the busy timeout already cover the web and the worker writing at once.

## Migration Plan

1. Release a new app build. Nothing changes until the owner pastes the snippet into Claude Desktop.
2. Rollback: remove the entry from Claude Desktop's configuration.
