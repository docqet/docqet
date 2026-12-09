---
docqet: capability
id: roll-up-exposure
name: Roll up exposure
description: >-
  Everyone sees the exposure of each capability, feature, area, persona,
  initiative and the whole product.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
  - rule:at-stake-is-risk-squared
  - rule:riskiest-leads-exposure
  - rule:roll-ups-weigh-by-level
uses: [concept:exposure, concept:risk]
---

Exposure is risk one level up: each capability's led by its riskiest gap or
rated decision, on the same scale and banded by the same verdicts, with the
rest filling that band, then weighted by level.

Exposure is what [readiness](view-readiness.md) takes off
[maturity](work-out-maturity.md). It comes from [risk](score-risk.md).

## Includes

- Exposure is shown as a risk is: bars rising to its verdict, and its
  score out of 100, never a percentage, named as exposure.
- Beside each exposure, every gap and rated decision behind it, riskiest
  first, each at its risk, and on what.
- What drags it most: the riskiest gap or decision on the capability that
  adds most to it, or that nothing open on it puts anything at stake.
