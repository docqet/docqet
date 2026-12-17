---
docqet: capability
id: group-matching-feedback
name: Group matching feedback
description: >-
  The team groups feedback about the same thing, however it's worded, and names
  what it's about, to see how many users mean it.
stability: prototype
within: feature:feedback
used-by: [persona:support, persona:product-owner, persona:product-engineer]
follows:
  - rule:a-user-counts-once
uses: [concept:feedback]
---

## Includes

- A group starts when two pieces of feedback are put together, which is when
  it's named. It's never set up beforehand.
- It can be renamed, and two groups can have the same name.
