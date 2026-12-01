---
docqet: capability
id: access-tokens
name: Access tokens
description: >-
  People create personal access tokens so their scripts and tools can call the
  API as them, everywhere they belong or only in the organizations they
  choose.
stability: beta
within: feature:access
solves: [problem:others-can-act-as-you, problem:access-doesnt-match-the-job]
included-in: [initiative:mvp]
follows:
  - rule:tokens-carry-their-creators-access
  - rule:role-changes-apply-at-once
  - rule:tokens-stay-in-their-creators-organizations
  - rule:secret-shown-only-once
  - rule:managing-tokens-requires-a-session
  - rule:tokens-are-private-to-their-owner
  - rule:revoked-tokens-stop-working
  - rule:tokens-cover-all-organizations-by-default
  - rule:limited-tokens-work-only-where-limited
  - rule:limited-tokens-must-name-an-organization
  - rule:unlimited-tokens-follow-their-creator
  - rule:limits-need-the-creators-membership
  - rule:limited-tokens-reveal-only-their-organizations
  - rule:a-tokens-organizations-are-fixed
  - rule:limited-tokens-cant-act-elsewhere
  - rule:unknown-tokens-sign-no-one-in
  - rule:expired-tokens-sign-no-one-in
  - rule:expired-tokens-stay-listed
  - rule:deleting-someone-deletes-their-tokens
  - rule:bans-suspend-a-persons-tokens
  - rule:last-use-is-recorded
  - rule:limited-tokens-keep-an-organization
  - rule:limits-never-widen
  - rule:owners-see-a-tokens-limits
uses: [concept:access-token, concept:organization, concept:role]
---

## Includes

- Everyone lists and revokes their personal access tokens.
- Everyone sees where each of their tokens works.
