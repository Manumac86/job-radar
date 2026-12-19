# Design

## Context

**Current UI.** Seven screens in a flat rail: Dashboard, Offers, Pipeline, People, Sources, Notifications, Settings. The Star Atlas visual world is documented in `apps/web/DESIGN.md` (adopted in A-0039). The Impeccable critique of 17 December 2026 was run on fictional demo data only. It scored 23/40. Its findings appear here as F1–F24; screenshots of the current UI are in `apps/web/.impeccable/review/current/`, which git ignores.

**Merged features the redesign has to place.** The eligibility and recruiter-lens features (A-0048, A-0049) are merged. Today they add more text to a page that already reads as a wall (F1).

**Features coming from the handoffs.** Each one needs a home in the new information architecture, but is built by its own change (D9):

- conversations and reposts (A-0051);
- outreach drafts (A-0053);
- target companies by market;
- people roles;
- a weekly plan;
- an interview prep bank.

**What the owner asked for.** This is the measure for every decision below:

- the most useful thing for the search;
- metrics;
- practicality;
- no time wasted.

Each decision states the time it should save. The figures are estimates from the critique and the session the owner describes (about 15 new offers, 4 to 8 live applications and a few follow-ups a day). They are not measurements. Job Radar has no telemetry and this change adds none.

## Goals / Non-Goals

**Goals**
- One place that says what to do today.
- A verdict on every offer that can be read in seconds.
- Triage without the mouse.
- One page of metrics about replies.
- A navigation that has room for companies, people, prep and the plan.

**Non-goals**
- New data domains (companies, people roles, plan, prep bank, conversations): each is a later change (D9).
- A new visual world.
- Any change to scoring or prompts.
- Any automatic sending: drafts stay drafts.

## Decisions

### D1. Information architecture: three groups, seven entries, system at the foot

| Group | Entries | Job |
|---|---|---|
| (none) | Today | What to do now |
| Search | Offers, Companies, People | Find where to aim |
| Process | Pipeline, Interview prep, Metrics | Move what is in motion and learn from it |
| Foot | Sources, Settings | System |

The bell in the top bar replaces the Notifications entry.

**Conversations live in Pipeline**, as a second view next to the board, not as their own entry. A conversation hangs off an application or a company, and seven entries is already the ceiling for a rail scanned many times a day.

**Alternatives considered:**
- **One flat rail of eleven entries.** Every new domain would get a top-level link. Rejected: more than seven unordered options slows every visit (critique, cognitive load).
- **Company-centred navigation**, where everything lives under the company. Rejected as the main structure: offers from non-target companies still arrive every day and need triage. It survives as the Companies page, which lists each company's offers and people.

**Saves:** fewer trips. Today and the bell replace opening Dashboard, Notifications, Pipeline and People to find what is due: about 3–5 min a session (F3, F4).

### D2. Today's structure: a weekly-plan ledger (chosen), from a roll of three

Impeccable dealt three structures for the home. Mockups:

- **A — By company** (`mockups/today-alt-company.png`, the roll's lead). Each target company with something due is a row mixing its offers, people and follow-ups. Strong for a pure targeted search. Weak for offers outside the target list, which end up in an "other" row.
- **B — Plan ledger** (`mockups/today-plan.png`). Each weekly activity is a row: target vs done, then the items due today. Its strength is that it enforces "less applying, more outreach": the warning and the ordering come straight from the plan.
- **C — Day timeline** (`mockups/today-alt-timeline.png`). Fixed events first, then suggested slots. Its weakness is that slots invent a schedule the owner did not ask for.

**Chosen by the owner on 17 December 2026: B, with targets from day one.** It is the only one where the owner's own rule (targets per activity) drives the order. A survives as the Companies page.

**Today does not define the plan; it shows it.** Targets, the counts and the watch item belong to the `weekly-plan` change (A-0061). Today reuses its requirements "Weekly plan" and "Weekly plan watch item" and adds only two things: what is due today beside each row, and the ordering rule (outreach rows first when they are further behind the week's pace than applications). This avoids two warnings with different thresholds. That is why Today's task group (6) lands after A-0061, and there is no "no plan yet" fallback to build.

**Saves:** about 3–5 min a session of deciding what to do first, and it makes the outreach gap visible every day instead of at the end of the week.

### D3. Decision card first, generated text folded

The card answers four questions in one row:

1. Can I take it? Eligibility and its quote.
2. How does a recruiter see it? Score, must-haves met, sub-scores.
3. What will they miss? Up to three items.
4. What should I do next? One action.

**The next action comes from fixed rules, not from the model.** For example:

- not eligible: dismiss;
- a known person who has not been contacted: message them;
- otherwise, eligible and shortlisted: apply.

So it costs nothing and is predictable.

**Generated blocks fold to one line**, and the line carries the summary. Examples: "Why 84 · CV matches retrieval work; domain new"; "Company · 400 people · hires in Spain via EOR". The rationale is capped at two lines in the summary.

**Every generated section is capped on screen** at three bullets or two lines when open, so a long answer cannot push the card down. The addendum also asks that every generated line cite the offer or the CV. That needs a change to the prompts and the output schemas, so it is its own change, `cited-generated-text` (A-0065), opened on the owner's decision. The card shows a source beside each reason when A-0065 has landed, and nothing in its place before.

**The offer text is the original, with the must-haves highlighted** (from the recruiter-lens must-haves), not a rewritten summary.

**The recruiter-lens CV gaps are shown once.** The recommended-CV block's gaps list duplicates them today (F1).

**Alternatives considered:**
- **Ask the model for a shorter rationale.** Rejected for now: it changes scoring and spends calls. The summary line uses fields that already exist.
- **Tabs (Overview, Draft, Company, Timeline).** Rejected: tabs hide what exists. A folded line still says "v2, 90 words" or "researched 3 d ago".

**Saves:** about 60–120 s per offer opened, so 10–25 min a session at 10–15 offers (F1, F13).

### D4. Keyboard triage in a split view

The triage view is the offers list at 380 px with the decision card beside it. J/K move the selection, and the action keys act on it. Navigation keys follow common mail and issue trackers (J/K, /, ?), so they need no learning. Number keys pick a dismiss reason from the existing reason list. Keys are disabled inside text fields.

**On the offer detail, J/K follow the list the offer came from**, reusing the `?list=` context that "Back to offers" already keeps.

**On a phone there is no split view.** The detail gains a sticky bottom bar with the decide actions.

**Alternatives considered:**
- **Row buttons only.** Kept as well, for the mouse, but alone they still need a click per offer.
- **A command palette (⌘K) for everything.** Rejected as the main path: it is slower than one key for a repeated action. It remains possible later for search.

**Saves:** 5–10 s of navigation per decision, so 2–4 min a session, and the owner keeps their place in the list (F2, F16).

### D5. Snooze is a date, not a state

`snoozed_until` on the offer. The triage state is unchanged, so every query that already filters by state keeps working. The queue and the triage view leave out offers snoozed past today. The worker needs no job: "due" is computed at read time. Only the timeline note on return needs a daily pass, which uses the existing scheduler.

**Alternative considered:** a `snoozed` triage state. Rejected: it would touch every query and every MCP tool that reads the state.

**Saves:** offers the owner is unsure about stop coming back every session. This is small but recurring.

### D6. One Metrics page about replies

The top of the page answers "what gets a human to reply": a few numbers, each with its trend against the previous period, and one funnel per market (applied → reply → conversation with a human). Below it, everything that exists stays, folded:

- the funnel, merged with the response rate by source, since today they repeat the same sources;
- the nine response-pattern groupings;
- the calibration;
- the star field.

Offers ingested per day measure the radar, not the search, so they move to Sources.

**Alternative considered:** keep the dashboard and add a Metrics page. Rejected: two pages of numbers is what the owner asked to avoid.

**Saves:** about 30–60 s a visit, and no hunting between tabs.

### D7. Visual direction: a new system from the owner's manumartinez.dev theme

**Decision (owner, 17 December 2026):** run a visual round based on the theme of his own site, manumartinez.dev, instead of keeping Star Atlas. Star Atlas (A-0039) is replaced; DESIGN.md is rewritten when the chosen direction is built (task group 0).

**What is taken from the site** (read only, from its `app/globals.css`, `app/fonts.ts` and `PRODUCT.md`):

- a black stage, `#000`, with near-white ink `#f5f5f7` and three greys for secondary text;
- one blue for action (`#0071e3`) and a lighter blue for links and live state (`#2997ff`);
- Switzer for text and labels, Inter Display Bold for figures and titles;
- pill buttons and rounded cards.

**What changes for a dense daily tool:**

- body text at 15 px and secondary text never below 4.5:1 (the site's `#86868b` is used only at 18 px and up, or for non-text);
- states the site does not need: ok `#30d158`, warning `#ffd60a`, error `#ff453a`, each always paired with a word, never colour alone;
- a visible focus ring (2 px link blue with offset) on every control, fixing F-detector "focus ring missing";
- a light variant (`#f5f5f7` page, white cards, `#1d1d1f` ink, darker ok/warn/bad for 4.5:1), because Job Radar follows the system theme and the site is dark only;
- radius 14 px for cards (the site's 28 px is for showcase cards and wastes space in tables);
- keyboard caps on buttons that have a key.

**Two directions were mocked** (fictional data, `mockups/em/`, rendered with the site's fonts):

- **A — Pass (recommended).** Every entity card uses the same four field slots, like a wallet pass: a header (title and facts), primary fields (the three verdicts), secondary fields (sub-scores, company status) and actions. Offers, companies and people share them, so the eye learns one card. Dense enough for the triage split view. Mockups: `a-today.png`, `a-offer.png`, `a-offer-light.png`, `a-metrics.png`.
- **B — Keynote figures.** Big Inter Display figures lead each screen, as on the site's home: "1/10 decision-makers" at 56 px, the verdict "Yes" at 44 px. Closest to the site and very legible at a glance, but a third less fits on screen, and the triage list does not fit beside the card. Mockups: `b-today.png`, `b-offer.png`.
- **The usual** (shadcn defaults in the site's palette) was considered and not mocked: it keeps nothing of the site but the colours.

**Chosen by the owner on 17 December 2026: A.** Triage and Today are read many times a day; A keeps the site's look and the density the work needs. B's big figures are kept for the four top figures on Metrics.

**Fonts and the public repository.** Switzer is under the ITF Free Font License, which does not allow redistributing the font files in a public repository. Job Radar is published (MIT), so:

- Inter (OFL) and Inter Display (OFL) are committed and are the default;
- Switzer is loaded from a git-ignored local folder when present (`data/fonts/` or similar), so the owner's own build looks like his site;
- fonts are never loaded from the network (local-only rule).

**Fonts chosen by the owner on 17 December 2026** as above: Inter and Inter Display in the repo as the default, Switzer from a git-ignored local folder when present.

### D8. De-clutter what costs time without adding value

- **Hide company** leaves the button row. It stays inside Dismiss, with a count and Undo (F5).
- **The drawer** opens on stage, next step and the last notes. The interview and engagement forms open on demand, and the engagement form only for contract work (F7, F8).
- **Notifications:**
  - the Telegram setup leaves the notifications list and becomes one line;
  - an offer's match notification is marked read when the offer is triaged (F15).
- **The suggested rate** in the draft is shown only for contract offers (F17).
- **Detector and browser fixes** found by the critique:
  - Focus ring missing on outline buttons, inputs, switches and selects. The likely cause is `--shadow-xs: none` breaking the composed ring shadow in `globals.css`; to be checked in the cascade.
  - Home page 499 px wide at 390 (chart legend that does not wrap).
  - Wrapped tabs overlapping the table in "What gets responses".
  - Inactive tabs at 4.4:1 contrast.
  - Targets under 24 px (sort headers, list-editor icons, drag handles).
  - No skip link before the content.

**Saves:** about 10–20 s per application touched (F7, F8).

### D9. Order of the changes

Each is its own change, accepted separately. The other changes were proposed in parallel by the owner's other session from the two handoffs in `docs/`; this one does not duplicate them and depends on them where it shows their data.

1. **`apply-with-context`** (A-0050, the apply gate). Merged before any group here starts, because the decision card's next action and the grouped apply actions sit on its gate.
2. **`cited-generated-text`** (A-0065). Recommended before group 4, so the card's reasons carry their source when it ships. Group 4 does not block on it (the card shows no source line until it lands).
3. **This change, groups 0–5 and 7** (visual system, navigation, Metrics and Sources, snooze, decision card, keys, drawer). Group 0 starts once the owner picks direction A or B.
4. **`target-companies`** (A-0058) → **`ats-target-companies`** (A-0059) → **`company-people-outreach`** (A-0060) → **`weekly-plan`** (A-0061), in that order, as their own proposals say. Each adds its rail entry when it lands (Companies, People), styled with group 0's components.
5. **This change, group 6 (Today)**, after A-0060 and A-0061: its rows are the plan's targets and the people due. Until then `/` keeps today's dashboard content, restyled, as it does now.
6. **`interview-story-bank`** and **`pay-and-quick-reply`**. The Interview prep entry and its line on Today.
7. **Conversations and reposts (A-0051).** The Conversations view in Pipeline; the funnel counts conversations.

The weekly-plan change says it puts its panel on the current dashboard until this redesign lands. If it lands before group 6, group 6 moves that panel into Today rather than building a second one.

No text or template from the recruiter-eyes tool or the coaching sessions is copied; only the ideas are used.

## Risks / Trade-offs

- **Playwright contracts change** (labels, buttons, the dashboard). → Each task group updates the specs it touches. Roles and test ids are kept where the element survives.
- **Folding hides something the owner relied on.** → Each block's summary line says what is inside, and the open or closed state is remembered per block.
- **Single-key shortcuts fire by accident.** → Keys are off in text fields. Dismiss needs a reason key, and every action has Undo in its toast.
- **Today waits for four other changes.** → The other groups ship first and are useful on their own; Today is the last group.
- **Switzer missing on a public build.** → Inter is the committed default and the mockups were checked with both.
- **Time-saved figures are estimates.** → After two weeks of use, the owner says whether a session feels shorter. Job Radar adds no measurement of its own (no telemetry).

## Migration Plan

**No data migration except `snoozed_until`**, a nullable column added with a Drizzle migration. `/` becomes Today. The old dashboard's sections move to `/metrics` and `/sources`. Bookmarks to `/` still land on the home.

**Rollback:** revert the branch. The column is harmless if left.

## Decisions taken and open questions

Answered by the owner on 17 December 2026:

1. **Today's structure:** B, the plan ledger, with targets from day one (D2).
2. **Visual direction:** a new round based on manumartinez.dev (D7).
3. **Scope:** full, with the weekly plan and targets from day one. The plan itself stays in `weekly-plan` (A-0061); Today depends on it (D9).
4. **Generated text that cites its source:** opened now as `cited-generated-text` (A-0065).

5. **Visual direction:** A, Pass, with B's big figures kept for the four top figures on Metrics.
   - As built (group 8): the Pass is the offer's decision card, on the offer page and in the triage view. Companies and people came from their own changes (A-0058, A-0060) as tables and ruled detail pages, not Passes. Metrics has five top figures since A-0051 added conversations a week. Both are for the owner to confirm at 8.2; Passes for companies and people would be a follow-up change. Fonts: Inter and Inter Display (OFL) committed as the default, Switzer loaded from a git-ignored local folder when present (D7).

No open questions remain.
