## ADDED Requirements

### Requirement: Eligibility on the offer detail
The offer detail SHALL show an "Eligibility" line with the offer's status (eligible, sponsorship available, likely not eligible, not eligible) and the quotes from the offer that support it. An offer scored before eligibility existed SHALL show "Eligibility not checked yet".

#### Scenario: Not eligible offer
- **WHEN** the owner opens an offer capped for "UK right to work required"
- **THEN** the Eligibility line says "Not eligible" and quotes the offer's sentence about the right to work

#### Scenario: Sponsorship available
- **WHEN** the owner opens an offer whose eligibility is "sponsorship available"
- **THEN** the Eligibility line says "Sponsorship available" and quotes the sentence about sponsorship or relocation

### Requirement: Eligibility in the offers list
The offers list SHALL filter by eligibility status. A "Show not eligible" switch, off by default, SHALL control whether offers that are not eligible or likely not eligible are listed; when it is off they SHALL be left out of the rows, the total and the pagination. Offers without an eligibility status SHALL always be listed.

#### Scenario: Not eligible hidden by default
- **WHEN** the owner opens the offers list and one matching offer is "not eligible"
- **THEN** that offer is not listed and is not counted in the total

#### Scenario: Show not eligible
- **WHEN** the owner turns on "Show not eligible"
- **THEN** that offer is listed with its eligibility shown in the row

#### Scenario: Filter sponsorship offers
- **WHEN** the owner filters eligibility "sponsorship available"
- **THEN** only offers with that status are listed
