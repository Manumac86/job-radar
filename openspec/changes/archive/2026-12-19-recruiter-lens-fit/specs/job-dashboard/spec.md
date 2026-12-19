## ADDED Requirements

### Requirement: What a recruiter will miss
The offer detail SHALL show a "What a recruiter will miss" section listing the missing and partly met critical requirements, each with its status and evidence, followed by the CV variant gaps, without repeating an item. It SHALL also list every critical requirement with its status. An offer scored before this change SHALL show "Not checked yet".

#### Scenario: Gaps combined
- **WHEN** an offer has one missing must-have and the recommended CV variant has two gaps, one of them the same must-have
- **THEN** the section lists the missing must-have once and the other gap once

#### Scenario: Nothing missing
- **WHEN** every critical requirement is met and there are no variant gaps
- **THEN** the section says nothing obvious is missing
