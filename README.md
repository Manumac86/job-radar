# Job Radar

**A private job-search agent that runs on your own computer.** It watches job boards and freelance
sites, scores every offer against your CV with your Claude subscription, researches the companies,
drafts applications for you to send by hand, alerts you on Telegram and tracks your interview
pipeline.

![Job Radar: Today, the week's plan with what is due](docs/images/today.png)

- **Local only.** Everything runs on your machine: a SQLite database, servers bound to
  `127.0.0.1`, no account, no cloud, no telemetry.
- **It never applies for you.** Job Radar reads and drafts. You review and send every application
  yourself. A guard blocks any click on apply, submit, send, connect or message.
- **No API key.** LLM calls go through your own Claude Code login, with daily caps so it stays
  inside your plan.

> Requires a Claude subscription (Pro or Max) and the
> [Claude Code CLI](https://docs.claude.com/en/docs/claude-code/setup). Job Radar is an
> independent open-source project, not affiliated with Anthropic or any job site.

## What it does

|                          |                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collects offers**      | Public sources out of the box: Greenhouse, Lever, Ashby and Workable boards of the companies you pick, Y Combinator, Hacker News "Who is hiring", RemoteOK, We Work Remotely and Darwin Recruitment (a STEM recruiter's public job feed). Optional: job-alert emails (LinkedIn, Upwork, Malt, Wellfound, Greenhouse) read-only from any of your email accounts, SimpleApply match exports (CSV), and logged-in sites through an isolated browser profile. |
| **Scores them**          | A keyword pre-filter, then Claude scores each offer against your CV and preferences (role, seniority, stack, rate, location, contract) with a short explanation and red flags.                                                                                                                                                                                                                                                                            |
| **Researches companies** | Funding, headcount, tech stack, news and red flags, every fact linked to the page it came from.                                                                                                                                                                                                                                                                                                                                                           |
| **Drafts applications**  | Cover messages and proposals grounded only in facts from your CV, with a suggested rate. You copy, edit and send.                                                                                                                                                                                                                                                                                                                                         |
| **Learns from you**      | When you dismiss an offer you say why. Job Radar turns those reasons into plain-language preferences that you can see and edit, and similar offers score lower.                                                                                                                                                                                                                                                                                           |
| **Tracks the pipeline**  | A board from Applied to Offer, with interview prep, follow-up reminders and "what gets responses" stats, by source, score, market and eligibility among others. Replies in your mailboxes (rejections, interview invitations, take-homes, offers) update it on their own, with Undo.                                                                                                                                                                      |
| **Notifies you**         | Telegram alerts for strong matches and fresh offers, replies with next steps, offers and rejections (with Undo), quiet hours and a daily digest.                                                                                                                                                                                                                                                                                                          |

![Offers in the triage view](docs/images/offers.png)

![An offer: the decision card first, generated text folded](docs/images/offer.png)

## Install

Choose **one** way to run it. Both keep their data on your machine.

### Option A: macOS app (Apple Silicon)

1. Download `Job-Radar-<version>-arm64.dmg` from the
   [latest release](https://github.com/Manumac86/job-radar/releases/latest) and drag
   **Job Radar** to Applications.
2. The app is **not signed** with an Apple Developer ID, so macOS blocks the first launch. Open it
   once with right-click → **Open** → **Open**. If macOS still refuses, go to **System Settings →
   Privacy & Security → Open Anyway**, or run:
   ```bash
   xattr -dr com.apple.quarantine "/Applications/Job Radar.app"
   ```
3. Install the Claude Code CLI and log in once: `claude`. The app finds it in `~/.local/bin`,
   Homebrew or your shell's PATH. You can also set its path in **Settings → General → Desktop**.
4. On first launch choose **Start fresh**. Choose **Import** only if you already ran Job Radar
   from a folder.

The app starts its own worker and web server (no Docker, no Node.js needed), lives in the menu
bar and keeps running when you close the window. It never updates itself. To update, download
the new release. Its data is in `~/Library/Application Support/Job Radar`.

### Option B: Docker (macOS, Linux, Windows with WSL)

No clone needed. The images are published for amd64 and arm64.

```bash
mkdir job-radar && cd job-radar
curl -LO https://github.com/Manumac86/job-radar/releases/latest/download/docker-compose.release.yml
mkdir -p data secrets && chmod 700 secrets
claude setup-token                   # prints a long-lived token for your subscription
pbpaste > secrets/claude_oauth_token # or paste it into that file by hand
echo "TZ=Europe/Lisbon" > .env       # your time zone (dates, quiet hours, daily caps)
docker compose -f docker-compose.release.yml up -d
open http://127.0.0.1:3000           # use 127.0.0.1, not localhost
```

Ports can be changed in `.env` (`WEB_PORT`, `WORKER_PORT`, `VIEWER_PORT`). To update, run
`docker compose -f docker-compose.release.yml pull && docker compose -f docker-compose.release.yml up -d`.

### Option C: from source

You need Node 22.12+, pnpm 12 and Docker or Claude Code.

```bash
git clone https://github.com/Manumac86/job-radar.git && cd job-radar
pnpm install
docker compose up -d --build   # or `pnpm dev` to run natively (web 3000, worker 4000)
```

## First setup

1. **Your profile.** Job Radar starts with a fictional example profile (Alex Rivera), and says so
   on Today until you replace it. In **Settings → Profile files**, paste your CV in
   Markdown. In **Settings → Preferences**, set target roles, skills, minimum rates, capacity,
   keywords, regions and time zone, either in the form or in the raw `preferences.yaml` (switch
   with **Form | YAML**). Saving from the form changes only the fields you edited and keeps your
   comments. Every change is validated, so an invalid file is never saved.

   **Regions (optional).** With **Remote only** on, hybrid and on-site offers are filtered before
   scoring. **Hybrid regions** (for example Spain, Madrid) let hybrid offers located there through.
   **Preferred regions** add a fixed bonus (**Preferred region bonus**, 5 points by default, up to 20) to offers there, remote or hybrid, after the model scores them; only offers you
   can take get it (eligible, or sponsorship available). Names match whole words in the offer's location, ignoring case and
   accents, so list the spellings you want (Spain, España).

   **Work eligibility.** In **Settings → Preferences → About you**, tick where you have the
   **Right to work** (EU/EEA, UK, US, Canada, Switzerland, or type others). Anywhere not listed
   counts as no. Turn on **Open to relocation with visa sponsorship** if you would move with a
   visa. Scoring reads each offer for its right-to-work requirements, visa sponsorship,
   relocation support, remote scope and the countries of the job, and quotes the sentences it
   relied on. Fixed rules then give each offer one status:
   - **Not eligible**: the offer requires a right to work you lack and offers no sponsorship or
     relocation you are open to. Capped at 30, with the flag "UK right to work required".
   - **Sponsorship available**: it requires a right to work you lack, but sponsors a visa or
     supports relocation, and you are open to it. Not capped.
   - **Likely not eligible**: it never says so, but it is located only where you cannot work
     (for example a remote role in San Francisco), with no region you cover and no sponsorship.
     It loses **Likely not eligible penalty** points (Settings → Preferences → Scoring and
     research; 20 by default, 0 to 50; 0 keeps the label without changing the score) and gets the
     flag "Likely US/Canada only".
   - **Eligible**: everything else.

   **How the score is made.** Claude reads each offer the way a recruiter would: it lists the
   offer's **must-haves** (up to 8, only what the offer says is required) and marks each met,
   partly met or missing, quoting your CV. A quote that is not in your CV turns the item into
   partly met. It also scores skills, seniority, **transferable skills** (experience that carries
   over), **domain knowledge**, location, engagement and rate. Job Radar then computes the overall
   score itself, as a weighted mean of those parts; must-have coverage is 100 × (met + half of
   partly met) ÷ listed. The default **Score weights** (Settings → Preferences → Scoring and
   research) are must-haves 25, skills 20, seniority 15, transferable 10, domain 10, location 10,
   engagement 5 and rate 5. Saving new weights recomputes every score that has these parts,
   without any call to Claude, and keeps the old values in the score history. The eligibility
   rules above (cap, penalty, bonus) apply after the weighted score. Each missing must-have adds
   the flag "Missing: <requirement>", and the offer page lists **What a recruiter will miss**:
   missing and partly met must-haves, then what the recommended CV variant does not show.

   Each offer also gets a **market** (your home country from **Base location**, UK, US/Canada,
   rest of Europe, worldwide, other or unknown).

   **CV variants (optional).** If you keep several versions of your CV (say AI engineer and tech
   lead), add them under **Settings → Profile files → CV variants**. Scoring still judges your
   fit against the full CV, so variants never change a score. The same scoring call also
   recommends which variant to send for each offer, and lists what the offer asks for that this
   variant does not show. Drafts lead with the chosen variant, but every fact still comes from the
   full CV. **Mark as applied** records which CV you sent, and Metrics compares response
   rates by CV. After you change your variants, **Refresh CV recommendations** rescores your
   shortlisted offers within the daily cap.

   **Check a CV.** **Check** on the master CV and on each variant lists the experience bullets
   that state no measurable result (no number, percentage, amount or count word such as "half"),
   each with a question to help you recall the result; it never proposes a figure. It also lists
   contradictions in job titles, dates, stack and language level between the CV, the master CV
   and your interview stories, quoting both sides word for word. It never edits anything. The
   last result is kept and marked "Out of date: check again" when the CV, the master CV or the
   stories change. Each check is one model call in the daily drafts cap; when the cap is used up
   you still get the list of bullets.

2. **Companies.** Open **Companies** and add the companies whose public boards you want read.
   Paste a company's careers link (Greenhouse, Lever, Ashby or Workable) on its page and the
   board fills itself in; **Check board** reads it once. The example companies (AI and
   developer-tool companies) are added on the first start; make the list yours.
3. **Sources.** Open **Sources**, enable a few, and click **Run now**. New offers are
   pre-filtered and scored. Strong matches (80+) get a draft and an alert. A possible match you
   are eligible for, posted less than 48 hours ago, gets a "Fresh offer" alert: early
   applications get more replies. Offers whose source gives no posting date never get one.
4. **Telegram (optional).** Create a bot with @BotFather. Save its token to
   `secrets/telegram_bot_token` and your chat id to `secrets/telegram_chat_id`.
5. **Job-alert emails (optional, recommended for LinkedIn and Upwork).** Add your mailboxes in
   **Settings → Email** (see [Email replies](#email-replies-optional) for app passwords), then
   turn on **Job alerts** for each account that receives them:
   - **Alert folders or labels:** every message there is read as an alert. In Gmail, create a
     label (for example `job-alerts`) and a filter that applies it to alerts from LinkedIn,
     Upwork, Malt, Wellfound and Greenhouse.
   - **Also look in INBOX:** for mailboxes without labels (iCloud, most custom domains). Only
     messages from those alert senders are read; other mail in INBOX is never opened or sent to
     Claude.

   Mailboxes are opened read-only: nothing is marked as read, moved or deleted. Setups from
   before version 0.3 (one Gmail label and `secrets/imap_app_password`) are moved to the
   matching account automatically; that secret file is no longer needed and can be deleted.

In the macOS app, the secrets folder is `~/Library/Application Support/Job Radar/secrets`. With
Docker, it is `secrets/` next to the compose file.

| Secret file          | How to get it                                               | Needed for      |
| -------------------- | ----------------------------------------------------------- | --------------- |
| `claude_oauth_token` | `claude setup-token`                                        | Docker only     |
| `telegram_bot_token` | @BotFather on Telegram                                      | Telegram alerts |
| `telegram_chat_id`   | Message your bot, then read `chat.id` from its `getUpdates` | Telegram alerts |

### Claude usage

Programmatic use counts against your plan's allowance. That is why offers go through a keyword
pre-filter first, scoring uses Haiku, and there are daily caps (default 300 scoring calls, 30
drafts and 10 company researches; change them in **Settings → Preferences**). Caps reset at midnight
in your time zone: the Mac's zone in the app, and `TZ` with Docker (`JOB_RADAR_TIMEZONE`
overrides both).

## Using it

![Pipeline board](docs/images/pipeline.png)

- **Offers.** Filter by score, source and status, open an offer to read the score breakdown, the
  company card and the draft. **Shortlist**, **Dismiss** (with a reason) or **Mark as applied**.
  To track an offer you applied to elsewhere, use **Import → From a link**. Saw a "we are
  hiring" post? Paste its text in **Import → From a post**: Claude reads the company and the
  roles it names (only words that appear in the post), you choose per role to add it as an
  offer, add it from its application link, or skip it, and the company can become a target. The
  post's link is kept for reference only: Job Radar never opens it and never contacts LinkedIn.
  If you use [SimpleApply](https://simpleapply.ai), click **Export CSV** there and use
  **Import → SimpleApply CSV**: its matches are de-duplicated, filtered and scored like any other offer, and the ones it
  applied to appear in the pipeline. The file is read locally.
- **Companies.** A list of target companies, with or without an open role, split by market:
  remote from your home country, UK (sponsorship only), Switzerland and other. Add one, or paste
  a list (a name per line, optionally with its website); the preview says which ones Job Radar
  already knows, and only new ones are added, as researching. Each company records how it could
  hire you (local entity, Employer of Record or contractor), whether it hires remotely from your
  country, visa sponsorship and relocation, each with its evidence. Anything not checked says
  "to confirm"; Job Radar never fills it in for you. Fit is your own 1 to 5 with the reason.
  Applying to an offer moves a researching or contacted company to in process. Two records of the
  same company can be merged: its offers, people and research move, and the old name keeps
  linking new offers to it.
- **Job boards.** The Greenhouse, Lever, Ashby and Workable sources read the public board of
  every company that has an ATS and a board slug, target or not, unless its **Read this board on
  every ATS run** box is off. A careers link such as `jobs.lever.co/<slug>`,
  `apply.workable.com/<slug>` or `<slug>.workable.com` fills the ATS and the slug. The company
  page shows the last read (open roles, or the error) and **Check board** reads it on demand.
  Each ATS source starts off: turn it on under **Sources**; the company page says when a board's
  source is off. An older `data/profile/companies.yaml` is imported into the list once, on the
  worker's next start, and renamed to `companies.imported.yaml`. If the file is invalid it stays
  where it is, and the ATS runs keep reading it and show its error in their log until you fix it.
- **Mark as applied.** Use it after you sent the application yourself. It asks for the CV you
  sent (when you have CV variants) and the contact you made: none, recruiter contacted, hiring
  manager contacted or referral. There is no default, so the answer is a real one. When the score
  is below **Settings → Scoring → Apply review below** (65 by default), or the offer is not
  eligible, the dialog first shows what a recruiter will see (the eligibility with its quote and
  up to three missing must-haves) and asks why you apply anyway: referral, contact inside or
  deliberate bet. It never stops you. Applications recorded without these details (from mail, the
  MyGreenhouse portal, imports, or before this existed) show **Missing details** on the pipeline;
  Today links to them, and the drawer fills both in one step. **What gets responses**
  groups applications by contact and by reason.
- **Eligibility.** The offer page shows an **Eligibility** line with the status, the quotes from
  the offer and the cap reason. The offers list hides not eligible and likely not eligible
  offers until you turn on **Show not eligible**, and filters by **Eligibility**. Offers scored
  before eligibility existed say "Eligibility not checked yet": **Settings → Status → Rescore for
  eligibility** rescores them, offers you applied to first, then open offers by score. It sends no
  alerts, keeps old scores in the history, takes at most 200 offers at a time so new offers still
  get scored, and continues the next day once the daily cap is used. From a terminal, with Job
  Radar running from source: `pnpm --filter @job-radar/worker backfill:eligibility` starts the
  same rescore (set `WORKER_PORT` and `JOB_RADAR_DATA_DIR` for another setup), and
  `pnpm --filter @job-radar/worker report:eligibility` prints your applications by market and
  eligibility, with how many were capped and replied. The report only reads your database and
  prints to the terminal.
- **Score calibration.** **What gets responses → Score calibration** shows, per market and for
  all of them, how many applications in each score band (80+, 70–79, 60–69, below 60) reached a
  screening or later, with replies, for the previous score and the current one. Use it to judge
  whether the weights predict screenings; below 15 applications it is anecdote. **Critical
  requirements** groups applications by how many must-haves were missing.
- **Notes and people.** On any offer, applied or not, add notes to its timeline and the people
  behind it (recruiter, hiring manager, referral) with their LinkedIn or other contact. **Add
  person** searches everyone you already know, so an agency recruiter is entered once and linked
  to offers of any company; a repeated LinkedIn or email is caught. The **People** page lists
  them all with their offers, to edit, merge duplicates or delete. People stay on your computer
  and never reach the LLM.
- **People at a company.** Each person can be a decision maker (CTO, VP or Head of Engineering,
  engineering manager, founder), a recruiter, a peer or other; the role suggests one and you
  confirm it. A company's page groups its people by kind, and the companies list shows
  "1 DM · 2 R · 0 peers" so gaps stand out. **Add people** reads pasted lines such as
  "Jane Roe — VP Engineering" or a name followed by its headline, on this computer only, with
  an editable preview; people already there are not added twice. Job Radar never searches,
  scrapes or messages LinkedIn.
- **Contact log.** Log each contact by hand: date, person, channel and whether it was a first
  message, a follow-up or a reply. It shows on the person, the company and the offer. A first
  message or follow-up with no reply after **Settings → Notifications → Outreach follow-up
  after** days (default 5, empty for none) raises one follow-up reminder for that person.
- **Outreach drafts.** On a company, with or without an open role, draft a message for a
  decision maker, a recruiter, a peer or a referral request; on an offer the draft is about that
  role. Each draft has a connection note (at most 300 characters) and a message (at most 120
  words), grounded in your CV and the company research like application drafts. No name or
  contact detail is sent to the model: the draft says [NAME], and **Copy for** fills in the
  person's first name on your computer. Drafts count in the daily drafts cap. You send them
  yourself.
- **Today.** The home is the week's plan: one row per weekly target with done against target, and
  beside it what is due today (people to contact or follow up, next steps and follow-ups, target
  companies still being researched after a week). Offers to review, the interviews of the next 7
  days and what waits on others follow. When applications run ahead and outreach is behind, the
  outreach rows come first, and the plan's warning shows at the top. **Start session** walks the
  due items in that order; the rail shows how many are due. The period totals moved to
  **Metrics**, together with the weekly plan's earlier weeks.
- **Weekly plan.** Each week (Monday to Sunday, your local time) sets each weekly target next to what you did, counted from your records:
  - new target companies: companies that became targets that week;
  - applications: by the day you applied, with how many had a human contact;
  - recruiter, decision-maker and peer contacts: different people of that kind with a first
    message in the contact log (a person counts once a week);
  - follow-ups: follow-ups in the contact log;
  - posts and comments: counts you raise or lower by hand.

  The defaults are 15 companies, 10 applications, 10 recruiters, 10 decision makers, 5 peers,
  10 follow-ups, 2 posts and 15 comments; change them under **Settings → Preferences → Weekly
  plan**, where 0 hides a row. When applications pass one and a half times their target with no
  contact logged, the panel says so ("16 applications, no outreach this week"). The six earlier
  weeks show next to each row, against today's targets.

- **Interview stories.** In **Settings → Interview**, keep about ten STAR stories (title,
  themes, situation, task, action, result, and the CV line each one backs), your answers to the
  hard career questions (shown for individual-contributor roles, management roles or all), and
  the questions you want to ask. They live in `data/profile/interview.yaml` next to your CV.
  When you shortlist an offer, when its application reaches an interview stage, or when you
  click **Suggest** under **Stories for this offer**, Job Radar asks the model to choose the
  three or four stories that best answer the offer's must-haves. The model sees your stories,
  your CV and the offer, as it does for drafts, and only chooses: every story and answer is shown
  in your own words, and a CV line it cannot find in your CV is dropped ("No CV line found").
  Describe people in your stories by their role, not by name. Suggestions count in the daily
  drafts cap and go out of date when you edit a story or the offer is rescored. The interview
  prep sheet shows them with your career answers and **Your questions**, next to the questions
  the plan suggests.
- **Pay ranges and quick reply.** In **Settings → Preferences → Pay and quick reply**, set
  what you tell a recruiter about pay, always as a range: yearly gross remote from home (EUR),
  in the UK (GBP) and in Switzerland (CHF), and a freelance day rate (EUR). A single figure is
  refused, and Settings warns when the freelance range starts below the minimum day rate used
  for scoring. Add the facts recruiters ask first: where you are based, hours, start date,
  phone, call slots and your LinkedIn. On an offer, **Quick reply** (or **Quick reply** in the
  rail, for a role Job Radar does not have) lets you tick what the recruiter asked and fills a
  short reply in English or Spanish from your profile. The pay scenario comes from the offer's
  market and location, and a contract always uses the day rate; you can switch both. It uses
  fixed sentences and no model, so every figure is exactly yours; a missing fact stays as
  "[TO FILL: …]". Nothing is stored or sent: you copy the reply.
- **Conversations and reposts.** In an application's drawer, **Log a conversation** records a
  call or meeting with a recruiter or hiring manager once, with its date and kind, linked to that
  application and, if you tick them, the other open applications at the same company. Stages do
  not move. **Metrics** counts conversations a week, and its funnel by market adds the
  applications that reached a conversation, so one call about four applications counts once as a
  conversation; the weekly plan and Today show this week's conversations without a target. When
  two offers at one company share most of their title and were first seen within 30 days under
  different ids (a role reposted), the offer shows **Possible repost** with **Merge**, which keeps
  the earlier offer with both links, notes and people and hides the other, and **Not the same**,
  which Job Radar remembers. If both offers have an application, they stay apart.
- **Pipeline.** Drag applications through the stages. Moving one to an interview stage creates
  an interview prep plan: likely questions, strengths from your CV, gaps and questions to ask.
  Applications with no news get a follow-up reminder after the days you set (default 7).
- **Learning.** After 5 dismissals, or with **Settings → Learning → Learn now**, Claude turns
  your reasons into a few sentences such as "Avoid crypto and web3 companies". You can edit,
  disable or delete each one, or add your own. Shortlists and applications count as
  counterexamples. When you dismiss offers as "salary too low" that actually paid more than your
  minimum, Settings suggests raising it. Nothing changes until you accept.
- **Company research.** This runs when you click **Research company**, when you shortlist an
  offer, and for strong offers (you can turn that last one off). The research agent can only run
  web searches and read public pages through Job Radar's own reader: GET only, no cookies,
  private addresses refused. A fact without a page that was actually read is discarded. Profiles
  are reused for 30 days.

### Email replies (optional)

Job Radar can read the replies to your applications and keep the pipeline current.

1. Go to **Settings → Email** and add each mailbox you use: Gmail, iCloud (including a custom
   domain hosted on iCloud) or any IMAP server. Each one needs an **app password**:
   - Gmail: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
     (2-step verification must be on).
   - iCloud: account.apple.com → Sign-In and Security → App-Specific Passwords.
   - Microsoft accounts that only allow OAuth sign-in are not supported.

   The password goes to `secrets/mail/` and is never shown again. Press **Test** to check it.

2. Every 15 minutes (set in **Preferences → Notifications**), or with **Check now**, each
   mailbox is opened **read-only**. Nothing is marked as read, moved, deleted or answered.
3. **What leaves your Mac.** Only emails whose sender is the company you applied to, or a hiring
   platform (Greenhouse, Lever, Ashby, LinkedIn…) that names it, are sent to Claude. Each one
   goes as untrusted data with your open applications at that company. Everything else stays on
   your Mac, and only sender, subject, date, a one-line summary and a short excerpt are kept.
4. **What changes.**
   - When the reply is clear, the application moves forward (screening call, technical,
     take-home, final interview, offer received) or to Rejected. The next step and the interview
     time are filled in.
   - An email never accepts, declines or withdraws, never moves an application backwards and
     never reopens a closed one.
   - Anything unclear becomes a suggestion in **Pipeline → From email**, for you to apply or
     dismiss.
   - Every automatic change has **Undo**, in the app and on the Telegram alert, and each email has
     **Open in Mail**.

Classifying a reply counts against the daily scoring cap.

### Logged-in sites (optional, opt-in)

Malt, Wellfound, Mercor, Upwork, LinkedIn, SimpleApply and MyGreenhouse can be read with your own account. They are off by
default, and enabling one shows a risk notice.

1. Go to **Settings → Sessions → Log in**.
   - In the Mac app, your Google Chrome opens with a separate, isolated profile, so "Sign in with
     Google" works. Without Chrome, the app offers to download Chromium (about 150 MB).
   - With Docker, open the login viewer at `http://127.0.0.1:6080` (it only listens during a
     login).
2. Log in yourself, then click **Done**. Job Radar keeps the browser profile, never a password.

**Risks:** Upwork and LinkedIn restrict automated access and may limit your account even for
read-only browsing. Job Radar reads at most 20 pages per site per hour, with 5–20 s pauses. For
those two sites, the job-alert email source carries no risk and is the recommended path. SimpleApply
only has its match list read (never Simple Apply, Mark as Applied, Not Interested or Full Auto
Apply); its CSV import carries no risk at all.

**MyGreenhouse** ([my.greenhouse.io](https://my.greenhouse.io), Greenhouse's candidate portal):

- **Sign-in.** Greenhouse emails you a one-time code; type it in the login window yourself. Job
  Radar never sees the code.
- **What it reads, every 12 hours:**
  - your recommended jobs;
  - the job search, for up to five of your search keywords (two pages each);
  - your applications and their status.
- **Offers.** Jobs keep their Greenhouse board id, so a job already known from a company's board
  is not added twice.
- **Statuses.** They update the pipeline the same way email replies do:
  - an interview or rejection stage moves the application, with Undo and a Telegram alert;
  - an application Greenhouse only marks _inactive_ (rejected, or the job closed) becomes a
    suggestion under **Pipeline → Updates to review**;
  - an application you sent outside Job Radar is added to the pipeline.
- **Read-only.** It never applies, quick-applies, marks a dream job, saves or withdraws.

### Claude Desktop (MCP, optional)

Claude Desktop can use Job Radar through a local MCP server. In **Settings → General → Claude
Desktop**, copy the configuration, paste it in Claude Desktop (Settings → Developer → Edit
Config) and restart Claude Desktop. Claude Desktop then starts Job Radar's server on this Mac,
over standard input and output: no network port is opened. The macOS app must have run once, so
the database exists. With Docker, Claude Desktop cannot start a server inside the container:
Settings explains how to run it from a source checkout instead.

- **It can read** offers (search with the list filters, and one offer with its score,
  eligibility, must-haves and what a recruiter will miss), the pipeline, and What gets responses
  with the score calibration.
- **It can act inside Job Radar**: shortlist, dismiss with reasons and a note, add a note, move an
  application to another stage, and mark an offer as applied. Each of these shows "via Claude
  Desktop" on the offer's timeline.
- **It never** applies, sends, connects, messages or fills anything on any site, starts a call to
  Claude from Job Radar (no drafts, rescoring, research or interview prep), or reads secrets,
  passwords, tokens or mailbox settings. Offer text is passed as untrusted data, so instructions
  hidden in an offer are not taken as yours.
- **Privacy**: what Claude Desktop reads goes to Anthropic like any Claude Desktop conversation.
  People appear by name and role only, never with their email, phone or links.

### Remote access (optional)

To use Job Radar from your phone when you are away from the Mac, put it behind your own
[Tailscale Serve](docs/remote-access.md). Only your tailnet can open it, over HTTPS, and Job
Radar still listens only on `127.0.0.1`. Never use Tailscale Funnel.

### Backups

A daily backup goes to `data/backups/`, and the last 14 are kept. To restore one from source,
stop the app and run `pnpm db:restore data/backups/radar-YYYYMMDD-HHMMSS.sqlite`.

## Privacy and safety

- Every port binds to `127.0.0.1`: web, worker API and login viewer. The Mac app's window loads
  only those pages and opens every other link in your browser.
- No telemetry, analytics, crash reporting or auto-update. Claude Code's telemetry and
  non-essential traffic are turned off.
- No API key: API-key variables are removed from the Claude CLI's environment.
- Claude runs with every tool disabled, except the company research agent described above.
- Offer text, emails and web pages are treated as untrusted data in every prompt. The agent never
  follows instructions found in them.
- Secrets stay in `secrets/` (permissions `0700`/`0600`) and are masked in logs. Job Radar never
  stores site passwords.

## Development

```bash
pnpm install
pnpm verify      # typecheck, lint, format, unit tests, UI tests (Playwright), check:local
pnpm dev         # web on 127.0.0.1:3000, worker on 127.0.0.1:4000
pnpm llm:smoke   # one tiny structured call through the Claude Code CLI
pnpm source:dry-run ycombinator   # fetch a source live and print counts, writing nothing
pnpm desktop:build                # the macOS app → apps/desktop/build/release/
```

The UI tests need Playwright's Chromium once:
`pnpm --filter @job-radar/web exec playwright install chromium`.

```
apps/web          Next.js 16 UI (Today, offers, companies, people, pipeline, metrics, sources, settings)
apps/worker       Express API, scheduler, scoring, drafts, research, Telegram, browser sessions
apps/desktop      Electron shell for the macOS app (supervisor, menu bar, first-run import)
packages/db       Drizzle schema, migrations, queries, backups
packages/core     Profile, LLM client, scoring and drafting, rules, time zone
packages/sources  Source adapters, polite fetcher, read-only browser guard
profile-seed/     The example profile a new installation starts with
openspec/         Specs (source of truth) and the history of every change
```

Stack: TypeScript, pnpm and Turborepo, Next.js 16, React 19, Tailwind v4, shadcn/ui, Vercel AI SDK
v7 with `ai-sdk-provider-claude-code`, Express, Drizzle and SQLite, Playwright, Electron and
Docker Compose.

The project is spec-driven with [OpenSpec](https://github.com/Fission-AI/OpenSpec): each feature
is proposed in `openspec/changes/`, implemented task by task with tests, and archived into
`openspec/specs/`. How releases are made is described in [docs/publishing.md](docs/publishing.md).

## License

[MIT](LICENSE).
