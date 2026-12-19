## ADDED Requirements

### Requirement: Decision card misses match the Why section
The decision card's "What they will miss" SHALL list, up to three, the same items as "What a recruiter will miss" in the Why section, in the same order: missing must-haves, then partly met must-haves, then gaps of the recommended CV variant that do not repeat a listed must-have. A variant gap SHALL be marked "not in the recommended CV". The card SHALL say "Nothing obvious" only when both lists are empty.

#### Scenario: Must-haves met, variant gap
- **WHEN** an offer meets its only must-have and its recommended CV lacks Kubernetes
- **THEN** the decision card lists "Kubernetes" marked "not in the recommended CV", not "Nothing obvious"

#### Scenario: Gap already listed as a must-have
- **WHEN** "Kubernetes in production" is a missing must-have and the variant gap is "Kubernetes"
- **THEN** the card lists "Kubernetes in production" once
