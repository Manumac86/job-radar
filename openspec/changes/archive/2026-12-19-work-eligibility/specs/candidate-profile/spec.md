## ADDED Requirements

### Requirement: Work authorization and sponsorship
The profile SHALL state the regions where the owner has the right to work and whether the owner is open to relocation with visa sponsorship (default no). Any region not listed SHALL count as no right to work. The owner SHALL edit both in Settings, where the regions appear as a list with common choices (EU/EEA, UK, US, Canada, Switzerland) and free entries.

#### Scenario: Right to work edited in the app
- **WHEN** the owner adds "EU/EEA", leaves "UK" and "US" out, turns on "Open to relocation with visa sponsorship" and saves
- **THEN** the preferences file records the EU/EEA right to work and the sponsorship openness, and offers scored afterwards use them

#### Scenario: Existing profile without the new field
- **WHEN** a profile written before this change is loaded
- **THEN** it loads without error, its work-authorization list is kept as the right-to-work list, and sponsorship openness is off
