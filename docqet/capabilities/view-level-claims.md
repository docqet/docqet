---
docqet: capability
id: view-level-claims
name: View what a level claims
description: >-
  Everyone sees, for a capability, every outcome the rubric expects at its
  level, where each stands, with what says so, and what the next level
  would add.
stability: prototype
within: feature:stability
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:stability-level, concept:rubric, concept:evidence]
---

An outcome is held, with evidence or on trust, not held, not held by choice,
or open.

What each level expects is the [rubric](view-the-rubric.md). An outcome a
gap stops holding is a broken claim, which adds to that gap's
[risk](score-risk.md).
