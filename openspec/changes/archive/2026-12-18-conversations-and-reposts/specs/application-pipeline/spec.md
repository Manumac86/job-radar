## ADDED Requirements

### Requirement: Conversations with a human
The owner SHALL be able to log a conversation with a human (recruiter call, hiring-manager call, technical conversation or other) with its date, an optional person and an optional note, linked to one or more applications. The form SHALL offer the other open applications at the same company for linking. Each linked application SHALL list the conversation.

#### Scenario: One call about four applications
- **WHEN** the owner logs a recruiter call on Repostline's first application and also ticks the three other open Repostline applications
- **THEN** one conversation is stored, linked to the four applications, and each application shows it

#### Scenario: Conversation removed
- **WHEN** the owner removes a conversation
- **THEN** it no longer shows on any of its applications

### Requirement: Conversations keep stages
Logging, editing or removing a conversation SHALL NOT change any application's stage.

#### Scenario: Stage unchanged
- **WHEN** the owner logs a conversation on an application in "Applied"
- **THEN** the application stays in "Applied"
