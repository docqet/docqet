---
docqet: capability
id: view-feedback
name: View feedback
description: >-
  Everyone on the team sees all the feedback together, and beside each doc
  it's about, with how many users said it, when, and whether it's open, and can
  search and narrow it.
stability: prototype
within: feature:feedback
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support]
follows:
  - rule:a-user-counts-once
uses: [concept:feedback]
---

## Includes

- The team sums up a long piece in a line of their own, which lists show first.
  What the user said is always there in full.
