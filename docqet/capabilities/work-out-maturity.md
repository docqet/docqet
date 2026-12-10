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
  - rule:maturity-averages-capabilities
  - rule:roll-ups-come-from-capabilities
  - rule:promoting-raises-readiness
uses: [concept:maturity, concept:band, concept:stability-level]
---

Maturity is [readiness](view-readiness.md) before what's at stake: 100% less
what's short of GA and the outcomes left unmet. Each expected outcome a
gap or open decision leaves unmet costs it, more the further along the
capability is; a tradeoff never does.

## Includes

- Beside each maturity, its capabilities by level, what their levels
  would give with every outcome met, and how many outcomes are left unmet,
  by the level that first expects each.
