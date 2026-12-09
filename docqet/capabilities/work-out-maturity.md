---
docqet: capability
id: work-out-maturity
name: Work out maturity
description: >-
  Everyone sees how far along each feature, area, project, persona and
  initiative is, from what its capabilities earn of their stability levels,
  and the band that says what to expect from it.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
  - rule:maturity-is-earned
  - rule:roll-ups-weigh-by-level
uses: [concept:maturity, concept:band, concept:stability-level]
---

Maturity is half of [readiness](view-readiness.md), which takes
[exposure](roll-up-exposure.md) off it. Each expected outcome a gap or open
decision leaves unmet costs it; a tradeoff never does.

## Includes

- Beside each maturity, its capabilities by level, and what their levels
  would give with every outcome met.
