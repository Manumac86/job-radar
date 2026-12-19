# interview-prep Specification

## Purpose
Keeps the owner's own interview material (STAR stories, career answers and questions to ask) and matches it to each offer, so interviews draw on prepared, CV-consistent answers.

## Requirements

### Requirement: Story bank
The owner SHALL be able to keep STAR stories, each with a title, one or more themes (achievement, process improvement, pressure or deadline, aligning stakeholders, influence without authority, complex problem, decision with limited information, leading change, failure, disagreement), situation, task, action, result, and optionally the CV line it backs.

#### Scenario: Story saved
- **WHEN** the owner saves a story titled "Migration under deadline" with themes "pressure or deadline" and "leading change"
- **THEN** the story appears in the story bank with both themes

#### Scenario: Story without a CV line
- **WHEN** a story has no CV line
- **THEN** it is saved and shows "Not linked to the CV"

### Requirement: Suggested stories per offer
For an offer, the system SHALL suggest three or four stories from the story bank that best match the offer's requirements, each with the requirement it answers and a CV line quoted exactly from the CV. A suggestion whose story does not exist or whose CV line is not in the CV SHALL be dropped.

#### Scenario: Offer with must-haves
- **WHEN** suggestions are made for an offer whose must-haves include "led a team through a platform migration"
- **THEN** up to four stories are shown, one of them answering that must-have with its CV line

#### Scenario: Invented CV line
- **WHEN** the model returns a CV line that is not in the CV
- **THEN** that line is removed and the story shows "No CV line found"

#### Scenario: Empty story bank
- **WHEN** the story bank has no stories
- **THEN** no model call is made and the offer shows "Add stories in Settings to get suggestions"

### Requirement: When stories are suggested
The system SHALL make suggestions when an offer is shortlisted, when its application reaches an interview stage, and when the owner asks on any offer, within the daily drafts cap. Suggestions SHALL be kept until the story bank or the offer's score changes.

#### Scenario: Shortlisted
- **WHEN** the owner shortlists an offer and the story bank has stories
- **THEN** suggestions for that offer are made in the background

#### Scenario: Story bank edited
- **WHEN** the owner edits a story after suggestions were made
- **THEN** the offer shows its suggestions as out of date with "Suggest again"

### Requirement: Suggested stories shown
The offer detail and the interview prep sheet SHALL show the offer's suggested stories with their requirement and CV line.

#### Scenario: Interview prep
- **WHEN** the owner opens the interview prep sheet of an application with suggestions
- **THEN** the suggested stories show next to the generated plan

### Requirement: Career answers
The owner SHALL be able to keep career answers, each with a question, the answer and when to show it: individual-contributor roles, management roles or all roles. The system SHALL classify an offer's role from its title, without a model, and show the matching answers on the offer detail and in the interview prep sheet.

#### Scenario: Individual-contributor role
- **WHEN** the offer title is "Senior Software Engineer" and an answer is marked for individual-contributor roles
- **THEN** that answer is shown for the offer

#### Scenario: Management role
- **WHEN** the offer title is "Engineering Manager"
- **THEN** answers marked for individual-contributor roles are not shown, and answers marked for all roles are

### Requirement: Questions to ask
The owner SHALL be able to keep an editable list of questions to ask an interviewer, shown in the interview prep sheet apart from the questions the generated plan suggests.

#### Scenario: Owner's questions
- **WHEN** the owner has three questions saved and opens an interview prep sheet
- **THEN** "Your questions" lists those three and "Suggested for this offer" lists the plan's questions

### Requirement: The owner's words stay the owner's
The system SHALL never generate, rewrite or shorten a story, a career answer or a question; the model SHALL only choose among the owner's stories.

#### Scenario: Suggestion output
- **WHEN** stories are suggested for an offer
- **THEN** each suggested story is shown with the owner's own text, unchanged
