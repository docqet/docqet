---
docqet: gap
id: figures-follow-the-old-formulas
name: Readiness, maturity and exposure follow the old formulas
kind: product
on: [capability:view-readiness, capability:work-out-maturity, capability:roll-up-exposure, capability:find-the-next-step]
affects:
  - rule:at-stake-is-risk-squared
  - rule:riskiest-leads-exposure
  - rule:maturity-is-earned
  - rule:maturity-averages-capabilities
  - rule:risk-weighs-more-on-stable-work
  - rule:readiness-is-maturity-less-at-stake
  - rule:roll-ups-come-from-capabilities
  - rule:promoting-raises-readiness
  - rule:lowering-risk-raises-readiness
impact: inconvenient
likelihood: certain
reach: all
description: >-
  Figures are still worked out the old way: roll-ups weigh capabilities by
  level and areas average their features, so promoting can lower a roll-up
  and an area reads differently by where it's shown.
---

What's worked out today, against what the rules say:

- Roll-ups weigh each capability by its level, 2, 3, 4 and 6, in maturity,
  exposure and readiness alike.
- An area's, a project's and a product's maturity average their features,
  each rounded first and weighed by its band.
- Readiness is the roll-up's maturity × (1 − its share at stake), not the
  average of each capability's.
- An unmet outcome costs its share of its own level's rise, split across
  the outcomes the capability's level still expects, so promoting can lower
  what's earned.
- Lesser gaps fill the room left below their band's top in points, and a
  risk of 100 puts everything at stake.
- Steps leave out any gap or decision where the riskiest is already at the
  top of its band, and any decision with no ratings.

Closing it is rebuilding how the figures are worked out, with tests for
each rule it affects.
