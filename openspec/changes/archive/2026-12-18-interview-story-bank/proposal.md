# Proposal

Ledger item: A-0062. Related to A-0054 (the consistency check), which reads the story bank this change creates.

## Why

Job Radar already generates an interview prep plan when an application reaches an interview stage. The plan is written by a model from the CV and the offer. What it lacks is the owner's own material:
- the real stories they tell;
- the answers they have settled on for the hard career questions;
- the questions they want to ask.

In one interview in November, what the owner said contradicted their CV on a title, dates, the stack and their language level. Stories written once, kept next to the CV and matched to each offer avoid improvising, and give the consistency check (A-0054) something to compare against.

## What Changes

- **Story bank.** About ten STAR stories written by the owner. Each story has:
  - a title;
  - one or more themes: achievement, process improvement, pressure or deadline, aligning stakeholders, influence without authority, complex problem, decision with limited information, leading change, failure, or disagreement (with product, a founder or a client);
  - situation, task, action and result;
  - optionally, the CV line it backs.

  The stories are kept in the profile folder and edited in Settings.
- **Suggested stories per offer.**
  - For an offer, Job Radar suggests the 3 or 4 stories that best match its requirements, using the must-haves from the recruiter-lens score.
  - Each suggestion gives the requirement it answers, and the CV line it backs, quoted exactly from the CV.
  - Suggestions are made when the owner shortlists the offer, when its application reaches an interview stage, and on demand from any offer.
  - They are kept until the story bank or the offer's score changes.
  - The offer detail and the interview prep sheet show them.
- **Career answers.**
  - The owner writes answers to the career questions they expect, for example why the last role ended, or moving from a leadership role back to individual contributor.
  - Each answer says when to show it: for individual-contributor roles, management roles or all roles.
  - Job Radar tells the two apart from the offer title, without a model.
- **Questions to ask.** An editable list of the owner's own questions, shown in the interview prep sheet next to the questions the plan generates.
- The texts are always the owner's. Job Radar never writes or rewrites a story, an answer or a question; the model only chooses among the owner's stories.

## Capabilities

### New Capabilities

- `interview-prep`: the story bank, per-offer story suggestions, career answers and the owner's questions to ask.

### Modified Capabilities

- `candidate-profile`: new requirement "Interview material in the profile".

## Impact

- `packages/core`:
  - the schema and loading of a new profile file `interview.yaml`;
  - the story-matching call and its check;
  - the role-level classifier;
  - a fictional example in `profile-seed/`.
- `packages/db`: a `story_suggestions` table (offer, story ids, requirement, CV line, bank hash).
- `apps/worker`: suggestion triggers on shortlist and on interview stages.
- `apps/web`: story, career-answer and question editors in Settings; suggested stories on the offer detail and in the interview prep sheet. Placement follows the A-0057 redesign: suggested stories sit below the decision card, folded.
- LLM use: one short call per suggestion, within the daily drafts cap.
- Out of scope:
  - the consistency check itself (A-0054);
  - generating stories or answers.
