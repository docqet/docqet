---
docqet: capability
id: view-readiness
name: View readiness
description: >-
  Everyone sees how ready each capability, feature, area, persona,
  initiative and the whole product is to rely on, as its maturity less its
  exposure, with what pulls it down most.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
  - rule:readiness-is-maturity-less-at-stake
  - rule:promoting-never-lowers-readiness
uses: [concept:readiness, concept:maturity, concept:exposure]
---

What pulls each down most is capabilities at lower levels, the expected
outcomes the gaps and open decisions on them leave unmet, and what the rated
ones put at stake.

## Includes

- Every readiness says, beside it, what drags it most and the step that
  would raise it most, and links to its steps.
- Its gaps, its open decisions and what its
  [exposure](roll-up-exposure.md) comes from are each seen on their own.
- Every readiness says which capabilities it counts, by how they relate to
  what it's of: those a persona uses, those that solve a problem whoever
  uses them, or those in a feature, an area or an initiative.
