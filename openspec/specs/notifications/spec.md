# notifications Specification

## Purpose
Alerts the owner about strong matches, fresh offers, digests, interviews, prep plans and follow-ups in the app and through a private Telegram bot.

## Requirements

### Requirement: Telegram alerts
The system SHALL send Telegram messages to the owner's chat for strong matches (title, company, score, rate, posting age when known, one-line rationale, links to the local offer page and the source), fresh offers, interview reminders, expired sessions, sources stopped after repeated failures, and email replies or MyGreenhouse statuses that bring a next step, an offer or a rejection (company, role, one-line summary, the change made or suggested, and the next step with its date).

#### Scenario: Strong match alert
- **WHEN** an offer is classified strong
- **THEN** one Telegram message is sent for it, never more than once per offer

#### Scenario: Quiet hours
- **WHEN** a strong match arrives during configured quiet hours
- **THEN** it is held and delivered in a digest when quiet hours end

#### Scenario: Interview invitation by email
- **WHEN** an email moves an application to Screening call with an interview on 3 December
- **THEN** one Telegram message names the company, role and interview time and carries an Undo button, never more than once per email

#### Scenario: Acknowledgement only
- **WHEN** an email is classified as an acknowledgement or "other"
- **THEN** no Telegram message is sent

#### Scenario: Rejection seen in MyGreenhouse
- **WHEN** a MyGreenhouse status moves an application to Rejected
- **THEN** one Telegram message names the company and role and carries an Undo button, never more than once per status change

### Requirement: Daily digest
The system SHALL send a daily digest at a configured time with new strong and possible matches, applications awaiting response, and today's interviews and next steps.

#### Scenario: Morning digest
- **WHEN** the digest time is reached
- **THEN** one message summarizes the last 24 hours with counts and the top 5 offers by score

### Requirement: In-app notification center
The system SHALL show every notification in an in-app list with read and unread state, whether or not Telegram is configured.

#### Scenario: Telegram not configured
- **WHEN** no Telegram token is configured
- **THEN** notifications appear only in the app and Settings shows how to connect Telegram

### Requirement: Owner-only bot
The Telegram bot SHALL respond only to the configured owner chat id and ignore all other chats.

#### Scenario: Message from a stranger
- **WHEN** another chat messages the bot
- **THEN** the bot does not reply and the attempt is logged

### Requirement: Telegram action buttons
Telegram messages for email replies SHALL carry an Undo button for automatic changes and Apply and Dismiss buttons for suggestions. A button SHALL act only when pressed in the owner's chat and only once; the message SHALL then be edited to show the result.

#### Scenario: Undo from Telegram
- **WHEN** the owner presses Undo on a rejection alert
- **THEN** the change is undone and the message reads "Undone"

#### Scenario: Button pressed twice
- **WHEN** Undo is pressed again on the same message
- **THEN** nothing changes and the bot answers "Already undone"

### Requirement: Links in messages
Links to Job Radar pages in Telegram messages and in the daily digest SHALL use the "Open links at" address from the owner's preferences (`notifications.link_base_url`: only an http or https address, with no path, query or fragment) when it is set, and the local web address otherwise. The address SHALL be stored only in the owner's local profile, editable from Settings, and SHALL never appear in tracked files.

#### Scenario: Strong match opened on the phone
- **GIVEN** "Open links at" is set to the owner's tailnet address
- **WHEN** a strong match alert is sent
- **THEN** its "Open in Job Radar" link points to that address followed by `/offers/<id>`

#### Scenario: No address set
- **WHEN** "Open links at" is empty and the digest is sent
- **THEN** its offer links point to the local web address, as before

#### Scenario: Address with a path
- **WHEN** the owner saves "Open links at" as `https://my-mac.tailnet-name.ts.net/offers`, copied from the phone's address bar
- **THEN** the preferences are not saved and the form says it must be only the address, without a path

#### Scenario: Invalid address
- **WHEN** the owner saves "Open links at" as `my-mac` without a scheme
- **THEN** the preferences are not saved and the form says the address must start with http:// or https://

### Requirement: Fresh-offer alert
When an offer is scored, the system SHALL send one "Fresh offer" notification to the in-app center and to Telegram if the offer is eligible or has sponsorship available, its score is at or above the possible threshold, and its source gave a posted date less than 48 hours before the scoring time.

#### Scenario: Fresh possible match
- **WHEN** an eligible offer posted 20 hours ago scores 72 and the possible threshold is 65
- **THEN** one "Fresh offer" notification is sent, saying "Posted 20 h ago"

#### Scenario: Posted too long ago
- **WHEN** an eligible offer posted 3 days ago scores 72
- **THEN** no fresh-offer alert is sent

#### Scenario: Not eligible
- **WHEN** an offer posted 10 hours ago scores 72 and is likely not eligible
- **THEN** no fresh-offer alert is sent

#### Scenario: No posted date
- **WHEN** an eligible offer whose source gives no posted date is first seen and scored 72 within the hour
- **THEN** no fresh-offer alert is sent

### Requirement: Fresh-offer alert delivery
The fresh-offer message SHALL give the title, company, score, rate, how long ago the offer was posted and the first sentence of the rationale, with the links of a strong-match alert. A strong match that meets the same conditions SHALL get only the strong-match alert, which SHALL then say how long ago the offer was posted. The alert SHALL be sent at most once per offer and SHALL follow quiet hours.

#### Scenario: Fresh strong match
- **WHEN** an eligible offer posted 5 hours ago is classified strong
- **THEN** only the strong-match alert is sent, and it says "Posted 5 h ago"

#### Scenario: Rescored
- **WHEN** a fresh offer that already had a fresh-offer alert is rescored and still qualifies
- **THEN** no second alert is sent

#### Scenario: During quiet hours
- **WHEN** a fresh offer qualifies during quiet hours
- **THEN** its alert is held and delivered in the digest when quiet hours end

#### Scenario: Fresh offer later rescored as strong
- **WHEN** a fresh offer that had a fresh-offer alert is rescored and classified strong
- **THEN** the strong-match alert is also sent, because a strong match brings a draft and new information; a strong match rescored lower gets no fresh-offer alert
