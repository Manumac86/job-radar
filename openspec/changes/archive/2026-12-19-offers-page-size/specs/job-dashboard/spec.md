## ADDED Requirements

### Requirement: Offers per page
The offers list SHALL show 10 offers a page by default and SHALL let the owner choose 10, 25 or 50 under the table. The table box SHALL keep its height whatever the size; rows that do not fit SHALL scroll inside it and the page itself SHALL not scroll. The choice SHALL be remembered on this device across paging, filters, sorting and reloads, choosing a size SHALL go back to page 1, and the triage view SHALL page with the same size.

#### Scenario: Twenty-five a page
- **WHEN** the owner on page 2 chooses 25 offers per page
- **THEN** page 1 shows 25 offers in a box of the same height, scrolling inside it, and the pager counts pages of 25

#### Scenario: Remembered on this device
- **WHEN** the owner chose 25 and reloads, filters or sorts the list
- **THEN** the list still shows 25 offers a page

#### Scenario: Triage with a long page
- **WHEN** the triage list is taller than the window and the owner moves through it with J and K
- **THEN** the selected offer is scrolled into view and its decision card stays beside it in view; a card taller than the window scrolls inside its own column, opens at its top for each offer, and its heading is never pushed off screen at the end of the list
