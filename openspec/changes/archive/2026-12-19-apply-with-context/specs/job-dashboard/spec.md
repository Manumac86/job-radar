## ADDED Requirements

### Requirement: Missing details count
The dashboard SHALL show how many open applications are missing their CV sent or contact, linking to the pipeline filtered to them. It SHALL show nothing when there are none.

#### Scenario: Some missing
- **WHEN** three open applications have no contact recorded
- **THEN** the dashboard shows "3 applications missing details" linking to them
