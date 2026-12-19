## ADDED Requirements

### Requirement: Repost suggestions
The system SHALL suggest that two offers are the same role reposted when they are at the same company, their titles share most of their words, they were first seen within 30 days of each other, they come from different source ids, and de-duplication did not already join them. The offer detail SHALL show the suggestion with "Merge" and "Not the same", and "Not the same" SHALL be remembered.

#### Scenario: Repost with a new id
- **WHEN** Repostline's "Senior Frontend Engineer (React)" from a LinkedIn alert and "Senior Frontend Engineer" with another LinkedIn id arrive 20 days apart
- **THEN** each offer shows "Possible repost" of the other

#### Scenario: Not the same
- **WHEN** the owner chooses "Not the same"
- **THEN** the pair is not suggested again

#### Scenario: Different roles
- **WHEN** Repostline has "Senior Frontend Engineer" and "Data Engineer"
- **THEN** no repost is suggested

### Requirement: Repost merge
Merging SHALL keep the earlier offer, move the other offer's source links, notes, people and timeline to it, and hide the merged offer from every list and count. When both offers have an application, the system SHALL refuse to merge and say so.

#### Scenario: Merge
- **WHEN** the owner merges the later offer into the earlier one
- **THEN** the earlier offer lists both source links and the later offer no longer appears in the lists

#### Scenario: Both applied
- **WHEN** both offers have an application
- **THEN** Merge is refused with "Both have an application: keep them apart and link them through a conversation"
