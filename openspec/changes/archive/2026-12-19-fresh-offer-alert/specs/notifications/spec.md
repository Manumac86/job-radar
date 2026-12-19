## MODIFIED Requirements

### Requirement: Telegram alerts
The system SHALL send Telegram messages to the owner's chat for strong matches (title, company, score, rate, how long ago the offer was posted when the source gave a posted date, one-line rationale, link to the local offer page and to the source), fresh offers, interview reminders, sessions that expired, sources stopped for repeated failures, and replies found in email or statuses found in MyGreenhouse that bring a next step, an offer or a rejection (company, role, one-line summary, the change made or suggested, and the next step with its date).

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

## ADDED Requirements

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
