## 1. Decision card misses (A-0071)

- [x] 1.1 `recruiterMisses()` in `recruiter-gaps.ts`, used by the Why section; verified by its unit tests (order, a variant gap when every must-have is met, empty list)
- [x] 1.2 The decision card lists its first three, with variant gaps marked "not in the recommended CV"; verified by offer-detail.spec.ts (Keel: the missing must-have, then the Terraform gap, Kubernetes not repeated)

## 2. Import message (A-0072)

- [x] 2.1 The worker's import returns `queued` (being scored now) and `waiting` (scoring paused or not running); verified by import.test.ts (new, already scored, filtered never scored, paused)
- [x] 2.2 The web message says "scoring it now" only when queued, "it will be scored when scoring resumes" when waiting, nothing about scoring otherwise; verified by rescore.spec.ts (re-import of a scored offer)

## 3. Rescore one offer (A-0073)

- [x] 3.1 `ScoringService.rescore()` behind `POST /offers/:id/score`: keeps a scoring pause, refuses filtered offers; verified by scoring.test.ts
- [x] 3.2 "Rescore" in the Why block (also with no score or a failed one), "Awaiting score" while awaiting or scoring, no Rescore on filtered offers, the page refreshing itself meanwhile; verified by rescore.spec.ts (one more score in the history)
