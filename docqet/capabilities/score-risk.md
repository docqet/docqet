---
docqet: capability
id: score-risk
name: Score risk
description: >-
  Everyone sees each gap's and rated open decision's risk, from 0 to 100
  with a verdict, and what it comes from: its impact, likelihood and reach,
  the level of each capability it shows on, and whether it breaks a claim
  made there, with the riskiest first.
stability: prototype
within: feature:readiness
solves: [problem:decisions-made-blind, problem:unclear-what-helps-most]
included-in: [initiative:mvp]
uses: [concept:risk, concept:gap, concept:open-decision]
---

Risk is the first step of [readiness](view-readiness.md): it adds up, per
capability, into [exposure](roll-up-exposure.md).

## Includes

- How one gap's or decision's risk spreads across the capabilities it shows
  on, so the one it matters most for is plain.
- A decision with no ratings has no risk, and says so.
