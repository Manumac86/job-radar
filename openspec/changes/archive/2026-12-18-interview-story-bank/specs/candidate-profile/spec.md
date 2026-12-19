## ADDED Requirements

### Requirement: Interview material in the profile
The profile SHALL include an optional interview file holding the story bank, career answers and questions to ask. It SHALL be validated like the other profile files, editable from Settings, and the example seed profile SHALL include a fictional one.

#### Scenario: Missing file
- **WHEN** the profile has no interview file
- **THEN** the profile loads and the story bank, career answers and questions are empty

#### Scenario: Invalid story
- **WHEN** a story has a theme that is not in the list
- **THEN** Settings shows the exact field error and the other stories still load
