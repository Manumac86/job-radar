## 1. Profile

- [x] 1.1 Add the `pay` and `reply` sections to the preferences schema (D1), with fictional values in `profile-seed/`. Verified by schema tests:
  - a valid range;
  - a range where the minimum equals the maximum;
  - a missing scenario;
  - the warning about the minimum day rate.
- [x] 1.2 Add the pay ranges and reply facts to the Settings form, keeping the file's formatting. Verified by a Playwright test that saves a range and is refused a single figure.

## 2. Quick reply

- [x] 2.1 Add the reply builder with English and Spanish templates (D2), and the "[TO FILL: …]" placeholders. Verified by unit tests for each question, both languages, and missing facts.
- [x] 2.2 Add the scenario choice (D3) and the language default (D4). Verified by unit tests for contract, a UK market, a Swiss city, no offer, and a Spanish description.
- [x] 2.3 Add the quick reply panel on the offer detail and the standalone quick reply, with copy. Verified by a Playwright test on fictional data that checks the copied text. A test also asserts that no model call is made.

## 3. Docs and gate

- [x] 3.1 Update the user docs on pay ranges and quick replies. Verified by review.
- [x] 3.2 Run `pnpm verify`. Verified when it passes.
