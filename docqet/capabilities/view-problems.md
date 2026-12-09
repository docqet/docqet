---
docqet: capability
id: view-problems
name: View problems
description: >-
  Everyone sees each problem the software means to solve, who has it, the
  features solving it and how each does, and the capabilities they rely
  on.
stability: alpha
within: feature:problems
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:problem, concept:readiness, concept:maturity]
depends-on:
  - capability:view-a-product
  - capability:apply-states
  - capability:view-constraints
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:roll-up-exposure
  - capability:score-risk
---

Beside each problem is how far along and how ready those capabilities are.
The problems nothing solves yet are shown as such.
