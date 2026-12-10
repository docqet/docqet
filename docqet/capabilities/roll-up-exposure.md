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
  - rule:risk-weighs-more-on-stable-work
  - rule:roll-ups-come-from-capabilities
  - rule:lowering-risk-raises-readiness
uses: [concept:exposure, concept:risk]
---

Exposure is risk one level up: each capability's led by its riskiest gap or
rated decision, on the same scale and banded by the same verdicts, with
every one taking its share of what's left of that band, then weighed by what
each capability's level declares, so risk on dependable work counts most.

What it puts at stake is taken off what each capability earns in
[readiness](view-readiness.md). It comes from [risk](score-risk.md).

## Includes

- Exposure is shown as a risk is: bars rising to its verdict, and its
  score out of 100, never a percentage, named as exposure.
- Beside each exposure, every gap and rated decision behind it, riskiest
  first, each at its risk, and on what.
- Its biggest risk: the gap or rated decision with the highest risk score
  on any capability it counts, or that nothing open on it puts anything at
  stake.
