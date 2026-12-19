# Tasks

Ledger item A-0057. Do not start before the owner has approved this proposal (visual direction A and the fonts are chosen, design.md D7), and before A-0050 (apply-with-context) is merged. Group 6 waits for A-0060 and A-0061 (design.md D9). Every group runs `pnpm verify` before it is ticked, and is committed locally on its own.

## 0. Visual system

- [x] 0.1 Replace the Star Atlas tokens in `apps/web/src/app/globals.css` with the chosen direction's tokens (design.md D7), dark and light, keeping the shadcn variable names. Fix the focus ring (`--shadow-xs: none`). Verify: `impeccable detect` reports no contrast failure under 4.5:1 for text and no control without a visible focus ring; the existing Playwright suite passes.
- [x] 0.2 Fonts: commit Inter and Inter Display (OFL) as local files; load Switzer only from a git-ignored folder when present; no network font loading. Verify: a unit test of the font loader with and without the folder; `pnpm publish:sync` privacy scan finds no Switzer file.
- [x] 0.3 Build the shared card slots of direction A (header, primary, secondary, actions), the large figure block used only for the top figures on Metrics, and pill buttons with key caps. Verify: unit tests render each to static HTML with long text and check it wraps and cannot grow past its column; the 390 px check runs where the slots are used (group 4, `phone.spec.ts`).
- [x] 0.4 Rewrite `apps/web/DESIGN.md` from the built system with the Impeccable documenter. Verify: DESIGN.md names no Star Atlas token.

## 1. Shell and navigation

- [x] 1.1 Group the rail as described in design.md D1:
  - Today on its own;
  - Search: Offers, People;
  - Process: Pipeline, Metrics;
  - Sources and Settings at the foot;
  - notifications move to a bell with the unread count in the top bar.

  Counts per entry: offers to review and live applications (people due needs A-0060). Today, Companies, Interview prep and Metrics appear when their screens exist; until Today exists, `/` stays the Dashboard. Verify: a new Playwright spec, `navigation.spec.ts`, checks the groups, the bell count, and that the phone rail closes after choosing a page.
- [x] 1.2 Add a "Skip to results" link and fix the focus ring on outline buttons, inputs, switches and selects (the `--shadow-xs: none` interaction). Verify: a Playwright test tabs to an outline button and asserts a visible ring (non-`none` box-shadow or outline), in light and dark.
- [x] 1.3 Update the existing Playwright specs that navigate through the old rail or the Notifications link. Verify: `pnpm test:ui` passes.

## 2. Metrics page and Sources

- [x] 2.1 Create `/metrics` (spec "Metrics dashboard" as modified):
  - reply figures at the top;
  - reply rate by contact type, market and eligibility;
  - calibration;
  - the merged funnel and response-rate table;
  - the folded response-pattern groupings;
  - the star field.

  Verify: unit tests for the merged funnel query, and a Playwright test for the period switch and the anecdote note under 15 applications.
- [x] 2.2 Move offers ingested per day to Sources. Fix the legend so it wraps at 390 px, and the "What gets responses" tabs so they do not overlap at 390 px. Verify: a phone Playwright test asserts no horizontal page scroll on /metrics and /sources.
- [x] 2.3 Raise the inactive tab text contrast to at least 4.5:1 in both themes. Verify: `impeccable detect` on / and /metrics reports no low-contrast finding.

## 3. Snooze

- [x] 3.1 Add a nullable `snoozed_until` to offers (Drizzle migration), with snooze and unsnooze actions that record timeline events. Verify: db unit tests for snooze, unsnooze, and the read-time filter that drops snoozed offers from "to review".
- [x] 3.2 Add the daily pass that writes the "back from snooze" timeline note on the existing scheduler, with no LLM call. Verify: a worker unit test with a fake clock.
- [x] 3.3 Snooze in the UI: offer detail action, "snoozed N" count and filter on the offers list. Verify: Playwright test that snoozes for 3 days, sees the offer leave the list, then unsnoozes it.

## 4. Offer detail: decision card and folded text

- [x] 4.1 Add the next-action rules as a pure function from triage state, application, known people and eligibility (design.md D3). Verify: a unit table test covering not eligible, known person not contacted, shortlisted with no contact, and applied with a next step due.
- [x] 4.2 Build the header and decision card:
  - the header carries the facts (rate, type, remote, region, posted, source);
  - the card shows eligibility and its quote, score with must-haves and sub-scores, up to three items a recruiter will miss, and the next action;
  - the grouped decide and apply actions.

  Remove the duplicated CV-variant gaps. Verify: `offer-detail.spec.ts`, `recruiter-lens.spec.ts` and `work-eligibility.spec.ts` are updated and assert the card's contents on the UI test seed.
- [x] 4.3 Fold the generated and long blocks into summary lines that remember their state per block on the device: rationale (two lines), company, drafts with screening answers, description, score history, timeline. Use ruled sections instead of stacked cards. Verify: Playwright opens the draft block, reloads another offer, and finds it open. `impeccable detect` reports no nested cards on the detail.
- [x] 4.4 Move Hide company inside Dismiss, with the count of offers and Undo. Show the suggested rate only for contract offers. Verify: Playwright test for hide, then Undo; a unit test for the rate rule.
- [x] 4.5 Add the phone layout: sticky bottom bar with the decide actions, and deciding facts in the header. Verify: `phone.spec.ts` asserts the bar is visible and that there is no sideways scroll at 390 px.

## 5. Keyboard triage

- [x] 5.1 Add the triage view on /offers (list plus decision card) and row actions. Collapse the filters behind "Filters (n)". Verify: a Playwright test selects a row and sees its card; the filters, sort and search are kept in the URL.
- [x] 5.2 Add the keys J/K, S, D plus a number, Z, A, O, Enter, / and ?; keys are off in text fields; the next offer is selected after a removal; J/K on the detail follow the `?list=` context. Verify: a new `keyboard-triage.spec.ts` covers each scenario of the "Keyboard triage" requirement. Number keys follow the existing reason order (1 is "Salary too low"; the spec example says 2).
- [x] 5.3 Add the keys help panel and the hints shown on the buttons. Verify: Playwright opens the panel with ? and closes it with Escape.

## 6. Today

- [x] 6.1 Build the Today queries: offers to review, follow-ups due, interviews in 7 days, waiting on others, capacity. Each counts only items the owner can act on. Verify: db unit tests on a seeded fixture.
- [x] 6.2 Build `/` as Today, laid out as the weekly plan (design.md D2): the plan rows from `weekly-plan` with what is due beside each, the watch item at the top when it fires, outreach rows first when they are behind pace, then offers to review, interviews and waiting on others. Move the weekly-plan panel from the old dashboard if it is there. Include "Start session", the empty state and the first-run state. Verify: a Playwright spec covers every "Today" scenario; `phone.spec.ts` asserts no sideways scroll.
- [x] 6.3 Make interview reminders and the capacity warning point to Today. Verify: the existing notification tests are updated and pass.

## 7. Application drawer

- [x] 7.1 Reorder the drawer: stage and next step, the last three timeline entries, people, interview prep, interviews. The interview and engagement forms open on demand; the engagement form appears only for contract work or from "offer received" on. Verify: `pipeline.spec.ts` asserts the order and that no form is open; a full-time case shows no engagement form.

## 8. Documentation and owner check

- [x] 8.1 Update README screenshots from the demo seed and DESIGN.md (ruled sections, neutral disabled primaries, navigation groups) with the Impeccable documenter. Verify: the screenshots show only fictional data; `pnpm verify` is green.
- [x] 8.2 Owner check on the built app (web on 127.0.0.1 and the reinstalled macOS app), light and dark:
  - one triage session with the keys;
  - open three offers and decide from the card alone;
  - check Today and Metrics.

  Verify: the owner confirms in chat.

## Workflow follow-up

- After 8.2: askflow gates 4 and 5 for A-0057, then archive with `openspec-archive-change`.
- Order with the other changes (design.md D9): A-0050 first; A-0065 before group 4 if possible; groups 0–5 and 7; then A-0058 → A-0059 → A-0060 → A-0061; then group 6; then the story bank, pay and quick reply, and A-0051.
