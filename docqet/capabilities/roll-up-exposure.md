---
docqet: capability
id: roll-up-exposure
name: Roll up exposure
description: >-
  Everyone sees the exposure of each capability, feature, area, persona,
  initiative and the whole product: each capability's riskiest gap or rated
  decision as a share of the most its level allows, weighted by level.
stability: prototype
within: feature:readiness
solves: [problem:unclear-what-to-rely-on]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:exposure, concept:risk]
---

Exposure is what [readiness](view-readiness.md) takes off
[maturity](work-out-maturity.md). It comes from [risk](score-risk.md).

## Includes

- Beside each exposure, each capability's riskiest gap or rated decision,
  the one adding most first.
- For one capability, everything open on it as a share of the most its level
  could be exposed to, the riskiest picked out as what its exposure comes
  from, and when another ties it.
