# Proposal

Ledger item: A-0056.

## Why

The owner reviews their job search in Claude Desktop conversations, and today they copy data out of Job Radar by hand to do it. A local MCP server lets Claude Desktop read Job Radar directly (offers, scores, the pipeline, "What gets responses") and record the owner's decisions back in Job Radar, while every rule of the project still holds: local only, no new port, nothing sent or submitted to third-party sites.

## What Changes

- **A local MCP server** over stdio. Claude Desktop starts it as a process on the Mac; it opens no network port. It reads and writes the same local database as the app, through the same queries.
- **Read tools**:
  - search offers, with the list filters (text, score class, eligibility, state, applied, not eligible);
  - one offer in detail: score and sub-scores, rationale, red flags, eligibility with its quotes, must-haves and "what a recruiter will miss", CV recommendation, notes, the application's stage, and people by name and role only;
  - the pipeline by stage;
  - "What gets responses", including the score calibration.
- **Action tools**, inside Job Radar only:
  - shortlist an offer;
  - dismiss an offer with reasons and a note;
  - add a note to an offer;
  - move an application to another stage;
  - mark an offer as applied, which only records it, under the same rules as the app's "Mark as applied".

  Each action leaves a timeline entry that says it came from Claude Desktop.
- **Never outward**: no tool applies, submits, sends, connects, messages or fills anything on any site, and no tool exposes secrets, passwords, tokens, mailbox settings, or people's email, phone or links.
- **Untrusted text is marked**: offer descriptions and quotes go back wrapped as untrusted data, like the scoring prompt does, so instructions hidden in an offer are not taken as the owner's.
- **Setup**: Settings shows the ready-to-paste Claude Desktop configuration for this install (the macOS app or a source checkout), and the docs explain it.

## Capabilities

### New Capabilities

- `mcp-server`: the local MCP server for Claude Desktop, its tools, its limits and its setup.

### Modified Capabilities

None.

## Impact

- `apps/worker`: a second entry point, `mcp`, bundled next to the worker; tool handlers that call `@job-radar/db` only. Follow-ups that spend model calls in the app (company research on shortlist, learning after a dismissal, interview prep after a stage change) are not started from a tool.
- `apps/desktop`: the MCP bundle staged in the app's resources.
- `apps/web`: Settings → General → Claude Desktop, with the configuration snippet.
- New dependency: `@modelcontextprotocol/sdk`.
- Out of scope:
  - remote or HTTP MCP transports, and access from other devices;
  - drafts, rescoring, company research or anything else that spends LLM calls from a tool;
  - editing the profile or Settings from Claude Desktop.
