## ADDED Requirements

### Requirement: Target company follows the application
When an application is created for an offer whose company is a target with status researching or contacted, the system SHALL move the company to "in process" and note it in the company's history. The system SHALL never move a target company's status backwards automatically.

#### Scenario: Applying at a researched company
- **WHEN** Contoso is a target with status contacted and the owner marks a Contoso offer as applied
- **THEN** Contoso's status becomes in process and its history says why

#### Scenario: Parked company
- **WHEN** Fabrikam is parked and an application is recorded for a Fabrikam offer
- **THEN** Fabrikam stays parked
