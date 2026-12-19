## ADDED Requirements

### Requirement: Leads from a pasted hiring post
The owner SHALL be able to paste the text of a hiring post (Offers → Add → "From a post"), optionally with the post's link. The system SHALL read the text with one model call and show an editable preview of the company and each role named in the post; a company name or role title not found word for word in the text SHALL be dropped. Nothing SHALL be saved until the owner confirms. The system SHALL NOT open the post link or make any request to LinkedIn.

#### Scenario: Invented title
- **WHEN** the model returns a role title that does not appear in the post
- **THEN** that role is not shown in the preview

#### Scenario: No request to LinkedIn
- **WHEN** the owner pastes a post with its linkedin.com link and saves
- **THEN** Job Radar makes no request to LinkedIn

### Requirement: Offers from a hiring post
A role saved as an offer from a hiring post SHALL be stored with source "Added by you", the post as its description and the post link as its source URL, and SHALL be queued for scoring without the pre-filter; an offer already known for the same company and title SHALL be reused. A role with an application link in the post MAY instead be imported through "Add from link".

#### Scenario: Post naming two roles
- **WHEN** the owner pastes "Contoso is hiring a Senior AI Engineer and a Product Designer, remote in Europe" and confirms both roles as offers
- **THEN** two offers at Contoso are stored, queued for scoring, each with the post as description

#### Scenario: Role already known
- **WHEN** the post names "Senior AI Engineer" at Contoso and Job Radar has that offer from an ATS board
- **THEN** the preview shows the role as known, and saving creates no duplicate

#### Scenario: Post with an application link
- **WHEN** the post contains a job board link for the role and the owner picks "Add from its link"
- **THEN** the role is imported through "Add from link" as any pasted link
