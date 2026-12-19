---
name: Job Radar
description: A local job and freelance radar, read as ruled sections on a quiet ground, with one blue that acts.
colors:
  background: "#f5f5f7"
  card: "#ffffff"
  foreground: "#1d1d1f"
  muted-foreground: "#5e5e63"
  quiet-fill: "#ececf0"
  border: "#e2e2e7"
  input: "#c7c7cc"
  primary: "#0071e3"
  primary-foreground: "#ffffff"
  link: "#0066cc"
  ok: "#1a7f37"
  warn: "#8a5a00"
  warn-bg: "#fff6e0"
  bad: "#d70015"
  strong: "#1d1d1f"
  possible: "#424245"
  weak: "#6e6e73"
  sidebar: "#fbfbfd"
  sidebar-foreground: "#424245"
  background-dark: "#000000"
  card-dark: "#161617"
  popover-dark: "#1d1d1f"
  foreground-dark: "#f5f5f7"
  muted-foreground-dark: "#a1a1a6"
  quiet-fill-dark: "#1d1d1f"
  border-dark: "#2a2a2c"
  input-dark: "#3a3a3c"
  link-dark: "#2997ff"
  ok-dark: "#30d158"
  warn-dark: "#ffd60a"
  warn-bg-dark: "#2a2306"
  bad-dark: "#ff453a"
  possible-dark: "#d2d2d7"
  weak-dark: "#a1a1a6"
  sidebar-dark: "#0b0b0c"
  sidebar-foreground-dark: "#d2d2d7"
typography:
  display:
    fontFamily: "Inter (variable, local), ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontVariation: '"opsz" 32'
  page-title:
    fontFamily: "Inter (variable, local), ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
    fontVariation: '"opsz" 32'
  title:
    fontFamily: "Inter (variable, local), ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
    fontVariation: '"opsz" 32'
  section:
    fontFamily: "Switzer, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Switzer, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  body-small:
    fontFamily: "Switzer, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "Switzer, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  key-cap:
    fontFamily: "Switzer, Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
rounded:
  key: "5px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "9999px"
spacing:
  unit: "4px"
  field-x: "16px"
  field-x-wide: "20px"
  field-y: "12px"
  section-top: "20px"
  page-x: "16px"
  page-x-wide: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body-small}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.quiet-fill}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
    height: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.quiet-fill}"
    textColor: "{colors.foreground}"
  key-cap:
    typography: "{typography.key-cap}"
    rounded: "{rounded.key}"
    height: "20px"
    padding: "0 4px"
  nav-item:
    textColor: "{colors.sidebar-foreground}"
    typography: "{typography.body-small}"
    rounded: "{rounded.md}"
    height: "36px"
  nav-item-active:
    backgroundColor: "{colors.quiet-fill}"
    textColor: "{colors.foreground}"
  pass:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
  pass-header:
    backgroundColor: "{colors.quiet-fill}"
    typography: "{typography.title}"
    padding: "12px 20px"
  pass-field:
    typography: "{typography.body}"
    padding: "12px 20px"
  input:
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  big-figure:
    typography: "{typography.display}"
---

# Design System: Job Radar

## Overview

**Creative North Star: "The Pass"** (the owner's direction A)

The offer's decision card is the Pass: four slots the eye learns once. Around it, Job Radar is read the way a ruled ledger is read: a quiet ground, a page title, then ruled sections stacked down the column, each opened by a hairline and a plain heading. Lists are tables on hairline rows; long or generated text folds behind one summary line; lists of people and items stop at three and put the rest behind "N more". The eye moves down one column of rules instead of hopping between boxes. The owner reads it many times a day in a triage session, so the system stays quiet and lets the content be loud.

Colour is rationed. One blue (primary) fills the action that moves things forward; a second blue (link) marks links, focus and whatever is live under the eye; ok, warn and bad only ever travel with a word. Scores are ink weight and dot size, never a hue. Separation comes from rules and the tonal step between ground and card, never from shadows. Big type is rationed: Inter at its display optical size names pages and things, and the largest figures live on Metrics only.

Fonts are local by rule. Inter (variable, OFL) is committed and served by the app itself; the display voice is the same file at optical size 32. When the owner's own Switzer files sit in the git-ignored data folder, the app serves them from 127.0.0.1 and uses them first for text. Nothing is ever loaded from the network.

**Key Characteristics:**

- Ruled sections down one column, not nested cards; a card never sits inside a card.
- A grey page with white cards in light, a black stage in dark; both themes first-class.
- One action blue, one link and live-state blue; no third accent.
- Pill buttons that print their key cap when they have a shortcut.
- One card anatomy (the Pass) for the decision on an offer; 14 px corners; no resting shadows.

## Colors

A near-monochrome palette of ink and greys, with two blues for action and live state and three state colours that never appear without a word.

### Primary

- **Action Blue** (`--primary`, #0071e3 in both themes): the fill of the primary button, the selected chip in a filter row, the unread count on the bell and the fill of target progress bars and the active rail icon. One primary action per section; never running text.
- **Link Blue** (`--link`, #0066cc light, #2997ff dark): links, the focus marks (`--ring` carries the same value), the text caret, text selection (a 28% mix) and the ring around the selected offer's score dot.

### Neutral

- **Page / Stage** (`--background`, #f5f5f7 light, #000000 dark): the ground behind everything, and the browser theme colour.
- **Card** (`--card`, #ffffff light, #161617 dark; popovers #1d1d1f in dark): the Pass, the bordered offer list beside it, source and settings cards, dialogs and menus.
- **Ink** (`--foreground`, #1d1d1f light, #f5f5f7 dark): text and titles.
- **Secondary Ink** (`--muted-foreground`, #5e5e63 light, #a1a1a6 dark): facts, field labels, rail group labels, hints and trends. Both clear 4.5:1 on page, card and quiet fill.
- **Quiet Fill** (`--secondary`, `--muted`, `--accent`, #ececf0 light, #1d1d1f dark): the Pass header band (at 60%), secondary buttons, hover on ghost controls, the active rail item.
- **Rule** (`--border`, #e2e2e7 light, #2a2a2c dark) and **Input Rule** (`--input`, #c7c7cc light, #3a3a3c dark): hairlines between sections and rows, and around inputs.
- **Rail** (`--sidebar`, #fbfbfd light, #0b0b0c dark) with its own ink (#424245 light, #d2d2d7 dark).

### States

- **Ok** (`--ok`, #1a7f37 light, #30d158 dark), **Warn** (`--warn`, #8a5a00 on `--warn-bg` #fff6e0 light; #ffd60a on #2a2306 dark), **Bad** (`--bad`, shared with `--destructive`, #d70015 light, #ff453a dark). The light values are darker so they keep 4.5:1 on white.
- **Score classes** are ink weight: strong uses Ink, possible #424245 / #d2d2d7, weak #6e6e73 / #a1a1a6. Offer status annotations reuse these values (applied takes Ok, shortlisted takes Link Blue, the rest are greys).
- **Series** (`--series-1` to `--series-8` plus `--series-other`): a validated set for source charts only, never for state.

### Named Rules

**The Word With Every State Rule.** Ok, warn and bad always travel with a word ("Eligible", "Partly", "Missing", "to confirm"); a coloured dot, border or fill alone never carries a state. Test: hide the colour and the meaning survives.

**The Two Blues Rule.** Action Blue fills the action; Link Blue marks links, focus and the live item. No third accent and no gradients.

**The 4.5 Floor Rule.** Secondary text is never lighter than Secondary Ink on its ground. Lighter greys are for non-text marks only.

## Typography

**Display font:** Inter, variable and committed (two local woff2 subsets, weights 100 to 900), set through the `font-display` utility at optical size 32, weight 700 and -0.02em tracking. It names pages and things.
**Body font:** Switzer when the owner's local files are present in the git-ignored data folder, otherwise Inter, then ui-sans-serif and system-ui. It carries everything else, section headings included.
**Mono:** the system monospace (ui-monospace, SF Mono, Menlo), for raw identifiers only.

Figures are tabular in every table and in anything marked `data-tabular` (page descriptions included), so counts and scores line up.

### Hierarchy

- **Display** (700, 36 px rising to 48 px from the small breakpoint, line-height 1): the Big Figure value, on Metrics only.
- **Page title** (700 display, 34 px, line-height 1.05, balanced): the `h1` in every page header.
- **Entity title** (700 display, 24 px rising to 30 px): the offer title on its decision card; a company name on its page at 30 px. Offer titles in lists use the display face at 17 px, regular weight.
- **Title** (700 display, 18 px, line-height 1.25): the Pass header title and pipeline column names.
- **Section** (600 text face, 14 to 18 px): the heading that opens a ruled section; 18 px on Metrics, 14 px in side columns and the drawer.
- **Body** (400, 15 px, line-height 1.45): the default for the whole app.
- **Body small** (400, 14 px): facts under a title, buttons, rail items, fold summaries, trends.
- **Label** (500, 12 px, Secondary Ink): the label over each Pass field.
- **Key cap** (500, 11 px): the key printed inside a button.

### Named Rules

**The Rationed Display Rule.** The display optical size names things (pages, offers, companies, pipeline columns); section headings stay in the text face. Display-size figures (36 px and up) belong to the Big Figures on Metrics and nowhere else.

## Layout

A 16 rem rail beside the content, collapsible to icons and opening over the page on a phone. A 48 px top bar holds the rail toggle, the notifications bell with its unread count, and the theme toggle. The content column is centred at up to 96 rem, with 16 px side padding and 24 px top and bottom on a phone, 32 px on both axes from the medium breakpoint (768 px); a page can opt out of the cap to run full bleed (the pipeline board).

Every page opens with the same header: the page title, a one-line description in Secondary Ink, actions on the right, and a rule below (20 px above it, 24 px after it). Below that, content stacks as ruled sections: each starts with a 1 px top rule and 20 px of space, then its heading, an optional description and its body. Two-column detail pages (offer, company) keep the reading column on the left and a narrower column of side sections (people, outreach, contact log, notes) on the right; on a phone they stack.

Spacing runs on a 4 px unit. Every screen works at 390 px wide without horizontal page scroll: the Pass reflows (primary fields stack from the small breakpoint, 640 px, down; secondary fields go two per row), wide tables scroll inside their own frame, and text breaks long words rather than overflowing.

### Named Rules

**The Ruled Section Rule.** A new topic on a page starts with a hairline and a heading, not a new box. A bordered card holds one self-contained thing (the Pass, a source, a settings group, a Today list); a card never sits inside another card.

## Elevation & Depth

Flat at rest. Cards, inputs and outline buttons sit on the page with a hairline and no shadow; depth comes from the tonal step between page, card and the Pass header band. The resting shadow tokens are a transparent shadow (`0 0 #0000`) rather than `none`, because `none` in a shadow list also drops focus rings drawn with box-shadow.

**Shadow Vocabulary** (overlays only):

- `md` (`0 8px 24px -12px rgb(0 0 0 / 0.18)`, 0.6 alpha in dark): menus and popovers.
- `lg` (`0 12px 32px -12px rgb(0 0 0 / 0.22)`, 0.65 in dark): dialogs and the application drawer.
- `xl` and `2xl` (0.26 and 0.3 alpha, 0.7 and 0.75 in dark): reserved for larger floating surfaces.

**The Flat Card Rule.** A card never lifts, at rest or on hover; only things that float over the page (menus, dialogs, sheets, toasts) cast a shadow.

## Shapes

Two shape families. Actions are pills: every button, filter chip and the bell are fully rounded, from the 24 px extra-small button to the 40 px large one. Containers are gently rounded: the Pass and cards at 14 px, dialogs at 10 px, inputs, rail items and bordered lists at 8 px, badges at 6 px, key caps at 5 px. Inside a Pass, slots are divided by 1 px rules only, and the card clips its header band to its corners. Score dots are circles whose diameter carries the score class: 12 px strong, 8 px possible, 4 px weak, a dashed 8 px ring when unscored.

## Components

### Buttons

Pills with a medium 14 px label; a button with a shortcut prints its key cap after the label through the `shortcut` prop.

- **Primary:** Action Blue fill, white text; hover at 90%.
- **Outline:** page fill with a hairline (input-tinted fill in dark); hover takes the quiet fill.
- **Secondary:** quiet fill; hover at 80%. **Ghost:** no fill until hover. **Link:** blue text, underline on hover.
- **Destructive:** Bad fill with white text (60% in dark).
- **Sizes:** 24, 32, 36 (default) and 40 px tall; square icon variants at the same heights.
- **States:** keyboard focus turns the border Link Blue and adds a 3 px Link Blue ring at 50%; a disabled primary turns neutral (Muted surface, secondary ink, full opacity), so an unavailable action never reads as a washed-out blue; other disabled buttons drop to 50% opacity; none takes pointer events; an invalid control takes a Bad border and ring.

### Key Cap

A small capsule (20 px tall, at least 20 px wide, 5 px corners, a border at 30% of the current colour, 11 px medium) showing the key for an action. It inherits the colour of what it sits in, so it reads on a blue pill and on a quiet one. Hidden from screen readers; the shortcut is announced elsewhere.

### Navigation rail

Grouped by what the owner is doing. Today stands alone at the top. **Search** holds Offers, Companies and People. **Process** holds Pipeline, Quick reply and Metrics. The foot, under a rule, holds Sources and Settings. There is no Notifications entry: the bell in the top bar replaces it, with the unread count in an Action Blue capsule. The brand row (the radar mark and "Job Radar" in the display face at 20 px) sits above a rule.

Items are 36 px tall with 8 px corners, a 16 px icon and the label in Rail ink. The active item takes the quiet fill, Ink and medium weight, and its icon turns Action Blue; the item itself is never filled with blue. Today, Offers and Pipeline show a tabular count (due, to review, live) with a spoken label.

### The Pass (offer decision card)

The four-slot card that carries the decision on one offer, in the triage preview beside the offer list and at the top of the offer page: a 14 px card with a hairline on the Card ground.

1. **Header:** the quiet fill at 60% with a rule below; the title in the display face, facts in 14 px Secondary Ink, a status badge, and the score (dot plus figure) on the right.
2. **Primary fields:** up to three verdicts side by side ("Can I take it?", "How a recruiter sees it", "What they will miss"), divided by vertical rules, stacked on a phone.
3. **Secondary fields:** a denser 14 px row of detail, four across (two on a phone), with a rule above.
4. **Actions:** the next step on the left and a wrapping row of pill buttons with key caps, 8 px gaps, a rule above, the primary action last.

Each field is a 12 px medium label in Secondary Ink over its value. As built, the Pass is the offer's decision card (on the offer page and in the triage view); companies and people are table rows and ruled detail pages. Direction A also imagined Passes for them: that is recorded for the owner's check, not a rule here.

### Fold

A `<details>` block for long or generated text: a rule above, 12 px vertical padding, a chevron that turns 90 degrees when open, the title in medium weight and a two-line summary in Secondary Ink that hides when open. The body indents 24 px. The open or closed choice is remembered per kind of block on this device, and the fold still works without storage. Stacked folds make the offer page's reading column a ruled list.

### Capped list

Shows at most three items, then "N more" in 14 px Secondary Ink that opens the rest in place.

### Big Figure

A label (14 px medium, Secondary Ink), a value in Display with tabular figures, and an optional trend written in words (14 px Secondary Ink). Used only for the row of top figures on Metrics.

### Tables

Hairline rows, either on the page or inside one bordered frame; Secondary Ink column heads, tabular figures, names in medium Ink as links. Used for the offers table view, companies, people and the weekly targets.

### Inputs

36 px tall, 8 px corners, an Input Rule border, transparent fill (input-tinted in dark), 16 px text on a phone so mobile browsers do not zoom and 14 px from the medium breakpoint, placeholder in Secondary Ink. Focus uses the same border-plus-ring as buttons.

### Focus

Two marks, both Link Blue. Links, fold summaries and other plain focusable elements take the global outline: 2 px solid at a 2 px offset. Buttons, inputs, badges and tabs suppress the outline and draw a Link Blue border with a 3 px ring at 50%; rail items draw a 2 px Link Blue ring. Every focusable element shows one of these on keyboard focus.

## Do's and Don'ts

### Do:

- **Do** open each new topic with a ruled section (a 1 px top rule, 20 px, a heading) instead of a new card.
- **Do** use the Pass for the decision on an offer, with its four slots in order.
- **Do** pair every ok, warn and bad colour with a word.
- **Do** keep secondary text at Secondary Ink (#5e5e63 light, #a1a1a6 dark) or darker against its ground.
- **Do** give a button that has a keyboard shortcut its key cap through the `shortcut` prop.
- **Do** fold long or generated text, and cap lists at three with "N more".
- **Do** keep tabular figures in tables and counts.
- **Do** check both themes and a 390 px width.
- **Do** serve fonts locally: Inter committed, Switzer only from the git-ignored data folder.

### Don't:

- **Don't** nest a card inside a card, or wrap a ruled section in a box.
- **Don't** use Big Figure or display-size numbers outside Metrics.
- **Don't** signal a state, a score class or a status by colour alone, or code scores by hue.
- **Don't** add a third accent colour or gradients, and don't fill the active rail item with blue.
- **Don't** put a resting shadow on a card or lift it on hover; shadows are for floating overlays.
- **Don't** set a shadow token to `none`; use the transparent shadow so focus rings survive.
- **Don't** suppress the focus outline on a control without drawing the ring instead.
- **Don't** add a Notifications entry to the rail; the bell owns it.
- **Don't** commit Switzer files or load any font from the network.
