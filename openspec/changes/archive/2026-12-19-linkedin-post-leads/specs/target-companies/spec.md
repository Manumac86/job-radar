## ADDED Requirements

### Requirement: Company lead from a hiring post
Saving a pasted hiring post with "Add the company as a target" SHALL make the company a researching target, matching a known company instead of creating a duplicate, and leaving a company already in the target list with its status. The option SHALL be checked by default and SHALL be required when no role is saved as an offer. The company's history SHALL show a "Hiring post" entry with the post text, its link when given, and the date.

#### Scenario: Post with no clear role
- **WHEN** the owner pastes "We are growing the Fabrikam engineering team this quarter, reach out" and saves
- **THEN** Fabrikam becomes a researching target and its history shows the hiring post

#### Scenario: Company already a target
- **WHEN** the post is from Contoso and Contoso is a target with status contacted
- **THEN** Contoso stays contacted and its history gains the hiring post
