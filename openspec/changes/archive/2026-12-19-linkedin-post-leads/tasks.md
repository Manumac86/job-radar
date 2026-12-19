# Tasks

## 1. Extraction

- [x] 1.1 Add the post prompt, its schema and the word-for-word guard on the company and the titles (D2). Verified by unit tests with a fake model on fictional posts: two roles, no role, and an invented title dropped.
- [x] 1.2 Add the stable external id (D3). Verified by unit tests: the same post gives the same ids; a different title gives a different id.

## 2. Worker

- [x] 2.1 Add the preview endpoint: extraction plus matching against known companies and offers (D1). Verified by worker tests: new company, known company, known role.
- [x] 2.2 Add the save endpoint (D1, D4):
  - offers saved with source "Added by you", queued without the pre-filter;
  - the target upsert;
  - the "Hiring post" history entry;
  - "Add from its link" through the existing import;
  - no request to the post link.

  Verified by worker tests with a fetcher that fails on any LinkedIn request, for the spec scenarios.

## 3. Web

- [x] 3.1 Add the "From a post" tab with the editable preview and the target option, which is required when no role is saved. Verified by a Playwright test in test mode with fictional posts: two offers saved, a company lead only, and the role-already-known case.

## 4. Docs and gate

- [x] 4.1 Update the user docs on adding offers. Verified by review.
- [x] 4.2 Run `pnpm verify`. Verified when it passes.
