# Design

## Context

- "Add from link" already has a fallback that reads pasted offer text with a model (`extractOfferWithLlm`). It also reuses offers by external id or by company and normalized title within 60 days.
- Target companies have an upsert with a duplicate match, and a dated history.
- The import runs in the worker. The web dialog has the tabs "From a link" and "SimpleApply CSV".

## Goals / Non-Goals

**Goals:**
- One paste turns into offers, a company lead, or both, after a preview the owner can edit.
- No LinkedIn traffic of any kind.

**Non-Goals:**
- People from the post.
- Posts that name several companies.

## Decisions

### D1. Preview, then save

- **Preview call:** returns the extraction, matched against known companies and offers. It saves nothing.
- **Save call:** takes the edited preview.
- **Alternative:** save directly, like "Add from link". Rejected: a post is vaguer than a listing, and the owner must decide offer or lead per role.

### D2. A separate prompt for posts

The prompt returns:
- `company`: a name, and a website when stated;
- `roles[]`: title, location text, and the application URL when one appears in the text.

Both the company and each title must pass the same word-for-word check used for cited text.
- **Alternative:** reuse the single-offer extractor. Rejected: it assumes one role and invents fields such as the engagement type.

### D3. A stable external id

Each offer gets `post:<sha1 of normalized post text>:<normalized title>`. Pasting the same post twice reuses the same offers. The 60-day company and title match still catches the same role coming from a board.
- **Alternative:** a random id. Rejected: a second paste would create a duplicate.

### D4. The link is stored only

- It is validated with the import URL check and kept as the offer's source URL and in the history entry. It is never fetched.
- "Add from its link" applies only to links found in the post text that are not LinkedIn links of any kind (`linkedin.com`, `lnkd.in`). The existing import would read a LinkedIn job link through LinkedIn's public guest page, which this change must not do. It hands the URL to the existing import.
- "Add from its link" follows redirects itself and refuses any hop to LinkedIn, so a short link that leads there is not opened. Company research never gets a LinkedIn host as a hint.
- **Alternative:** read the post link to fill in the text. Rejected: it is a request to LinkedIn, and the owner already has the text in front of them.
- An offer needs a source URL. A post pasted without a link points to the role's application link, or the company's website, or else to no page (`about:blank`); the offer page and the Telegram alert then show no link to open.

## Risks / Trade-offs

- [Posts often lack a location or a rate] → The offer is scored with what it has. The scoring rules already treat a missing rate as "rate unknown".
- [The model splits one role into two titles] → The owner skips one in the preview.
