---
docqet: capability
id: view-personas
name: View personas
description: >-
  Everyone sees, for each persona, the capabilities that serve them, how far
  along and how ready those are, and what would make them more ready.
stability: alpha
within: feature:personas
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:persona, concept:readiness, concept:maturity]
depends-on:
  - capability:view-a-product
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:roll-up-exposure
---
