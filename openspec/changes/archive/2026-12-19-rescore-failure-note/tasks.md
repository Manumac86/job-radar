## 1. Failed rescore note (A-0075)

- [x] 1.1 `RescoreFailed` note in the Why block and in the decision card's "How a recruiter sees it" when the offer has a score and its status is `scoring_failed`; verified by rescore.spec.ts (Rescore Failed Engineer: the note with its error and date in both places)
- [x] 1.2 Rescore stays and clears the note once a score lands; verified by rescore.spec.ts (the new score replaces 52 and the note goes)
- [x] 1.3 UI test seed: a fictional offer scored 52 whose latest scoring failed; verified by the UI suite in `pnpm verify` (no other spec's counts change)
- [x] 1.4 An offer whose only scoring failed keeps "Scoring failed: <error>" with Rescore and no rescore note, and an error ending in a period gets exactly one; verified by rescore.spec.ts (Never Scored Engineer; the seeded error ends in ".")
