---
docqet: capability
id: score-risk
name: Score risk
description: >-
  Everyone sees each gap's and rated open decision's risk, from 0 to 100
  with a verdict, and what it comes from, with the riskiest first.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:risk-is-its-ratings
uses: [concept:risk, concept:gap, concept:open-decision]
---

What a risk comes from is the gap's or decision's impact, likelihood and
reach, and nothing else: it's the same on every capability it shows on.

Risk is the first step of [readiness](view-readiness.md): it adds up, per
capability, into [exposure](roll-up-exposure.md).

## Includes

- Every capability a gap or decision counts on, and how many of them are
  started, since only those count toward exposure.
- A decision with no ratings has no risk, and says so.
