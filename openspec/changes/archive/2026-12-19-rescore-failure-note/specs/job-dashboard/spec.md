## ADDED Requirements

### Requirement: A failed rescore is shown next to the score it keeps
When the latest scoring of an offer that already has a score failed, the offer page SHALL keep showing that earlier score, and the Why block and the decision card's "How a recruiter sees it" SHALL say that the last rescore failed, with its error and the date of the score shown. Rescore SHALL stay available. When a new score lands, the note SHALL go. An offer that never had a score SHALL keep saying "Scoring failed" with its error instead.

#### Scenario: Rescore fails on a scored offer
- **WHEN** an offer scored 52 is rescored and the model's answer does not match the score format
- **THEN** the decision card and the Why block still show 52 and say "The last rescore failed: the model's answer did not match the score format. This is the score from <date of the 52>."

#### Scenario: Trying again
- **WHEN** the owner clicks Rescore on that offer and the new score lands
- **THEN** the page shows the new score and no longer says the last rescore failed

#### Scenario: Never scored
- **WHEN** the only scoring of an offer failed
- **THEN** the page says "Scoring failed: <error>" where the score would be, as before
