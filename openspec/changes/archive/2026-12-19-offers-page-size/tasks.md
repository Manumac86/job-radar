## 1. Offers per page (A-0074)

- [x] 1.1 `offersPageSize()` and the sizes 10, 25, 50 with unit tests
- [x] 1.2 The offers page reads the size from its cookie for both views; "Per page" under the table sets it and goes back to page 1. Verified by the UI test in 1.3 (table and triage at 25)
- [x] 1.3 UI test (offers-paging.spec.ts): 25 a page in a box of the same height that scrolls inside, the size kept across reloads, sorting and a filter, the triage view past the end landing on the last page of 25 with its last offer selected, and back to 10. The test seed has 18 offers, so J and K crossing pages is tested at 10 only
- [x] 1.4 In triage, the selected offer and its decision card stay in view beside a list taller than the window (sticky card, selected row scrolled into view); verified by offers-paging.spec.ts (1280x480, row 10 then J)
- [x] 1.5 In triage, a decision card taller than the window scrolls inside its column, so the end of the list never pushes its heading off screen, and the next offer's card opens at its top; verified by offers-paging.spec.ts (1100x400, scrolled to the end: the card's heading fully in view; K and J with the column scrolled down reset it to the top)
