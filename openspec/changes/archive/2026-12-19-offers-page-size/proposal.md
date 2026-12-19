## Why

The offers list shows ten offers a page in a box that fills the window. The owner wants to see more at once without the box growing: a choice of 10, 25 or 50 offers a page (A-0074).

## What Changes

- A "Per page" selector under the offers table offers 10, 25 and 50; 10 stays the default.
- The table box keeps its height; more rows scroll inside it.
- The choice is remembered on this device (a cookie read by the page), so it survives paging, filters, sorting and reloads. Choosing a size goes back to page 1. The triage view pages with the same size.

## Capabilities

### New Capabilities

### Modified Capabilities
- `job-dashboard`: the offers list's page size is the owner's choice.

## Impact

- `apps/web/src/app/offers/page.tsx`, `offers-table.tsx`, a new `page-size-action.ts` and `lib/offers-page-size.ts`. No database or worker change; the cookie never leaves the browser and the local web server.
