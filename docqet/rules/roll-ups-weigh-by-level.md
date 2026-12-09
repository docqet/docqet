---
docqet: rule
id: roll-ups-weigh-by-level
name: A roll-up weighs each capability by its level
kind: formula
description: >-
  Across capabilities, each weighs its level: Prototype 2, Alpha 3, Beta 4 and
  GA 6, and a draft nothing, so dependable work counts for more.
uses: [concept:maturity, concept:exposure, concept:stability-level]
---

Across some started capabilities, as in a feature, an area, a persona, an
initiative or a product, each weighs its level's weight: Prototype 2,
Alpha 3, Beta 4 and GA 6. A draft weighs nothing.

- **What's at stake** is the weighted average of each capability's share.
- **Maturity** is the weighted average of a feature's capabilities. An
  area's, a project's or a product's averages its features, each weighing
  what a capability in its band would, from Prototype for Experimental to
  GA for Established.
