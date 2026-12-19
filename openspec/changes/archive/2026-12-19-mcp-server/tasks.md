## 1. Shared rules and attribution

- [x] 1.1 Move the dismiss-reason cleaning and summary, and the CV-sent lookup, from the web actions into `@job-radar/db` or `@job-radar/core`, and use them from the web. Verified by the existing web and db tests staying green.
- [x] 1.2 Let `setTriage`, `moveStage`, `createApplication` and the note insert take an optional `via`, stored in the timeline event's data, and show "via Claude Desktop" on the offer timeline. Verified by db tests and a Playwright test on a fictional offer.

## 2. MCP server

- [x] 2.1 Add `@modelcontextprotocol/sdk` and the stdio server entry in `apps/worker/src/mcp/`: logs on stderr only, database opened without migrating, and a refusal when the database is behind the bundled migrations. Verified by a test that starts the server against a fictional database through an in-memory client, and by a test of the refusal.
- [x] 2.2 Add the read tools `search_offers`, `get_offer`, `get_pipeline` and `get_response_patterns` with the limits of design D4. Verified by tests on a fictional database:
  - the filters;
  - the 50-item cap;
  - the untrusted wrapper around a description holding instructions;
  - people reduced to name and role, with no email, phone or URL anywhere in any output.
- [x] 2.3 Add the action tools `shortlist_offer`, `dismiss_offer`, `add_note`, `move_application` and `mark_applied`, with the same rules as the app and no worker follow-ups (design D2). Verified by tests:
  - each action's effect and its "via Claude Desktop" timeline entry;
  - an unknown stage returns the list of valid stages;
  - an unknown offer returns an error;
  - no action calls the worker or the model.
- [x] 2.4 Check the tool list. Verified by a test that lists the tools, compares the names with the table in design D3, and fails if a tool name or description suggests sending, submitting, drafting, researching, rescoring or reading secrets.
- [x] 2.5 Add a `mcp` script to the worker package, and bundle `mcp.mjs` next to `worker.mjs`. Verified by a test that runs the bundle as a child process over stdio against a fictional database, lists the tools and checks no port is opened.

## 3. Desktop and Settings

- [x] 3.1 Stage `mcp.mjs` in the desktop app's resources, and pass to the web the paths the snippet needs. Verified by a desktop layout test.
- [x] 3.2 Add Settings → General → Claude Desktop, with the configuration snippet and a Copy button, for the app and for a source checkout. Verified by a unit test of the snippet builder for both cases (no secrets, the right paths) and a Playwright test that shows and copies it.

## 4. Docs and gate

- [x] 4.1 Add a "Claude Desktop (MCP)" section to the README: setup, the tools, what they never do, and the privacy note about people. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.

## 5. Follow-up from gate 5

- [x] 5.1 `mark_applied` asks for the same answers as Mark as applied in the app (A-0070): the contact always, the CV sent when variants exist, and a reason under the review level or when not eligible, with the recruiter view in the error. Verified by `apps/worker/test/mcp.test.ts`.
