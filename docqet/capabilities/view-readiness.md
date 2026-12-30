---
docqet: capability
id: view-readiness
name: View readiness
description: >-
  Everyone sees how ready each capability, feature, area, persona,
  initiative and the whole product is to rely on, as 100% less what's
  missing, with what pulls it down most.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
  - rule:readiness-is-maturity-less-at-stake
  - rule:roll-ups-come-from-capabilities
  - rule:promoting-raises-readiness
  - rule:lowering-risk-raises-readiness
uses: [concept:readiness, concept:maturity, concept:exposure]
---

What's missing is in three parts: what's short of GA, the outcomes the gaps
and open decisions leave unmet, and what the rated ones put at stake of what
the capabilities earn.

## Includes

- Every readiness shows its three parts, each with its size, adding up to
  what's missing from 100%.
- Every readiness counts the outcomes its capabilities' levels expect that
  the gaps and open decisions leave unmet, by the level that first expects
  each, beside its capabilities by level, its gaps and its open decisions.
- Beside it, the step that would raise it most, linking to its steps, and
  its biggest risk: the riskiest gap or rated decision open on the
  capabilities it counts, by risk score, linking to it.
- From the command line and the API, what drags it most is also said: the
  largest of the three and, within it, the capability, gap or decision that
  would give back most.
- Its gaps, its open decisions and what its
  [exposure](roll-up-exposure.md) comes from are each seen on their own.
- Every readiness says which capabilities it counts, by how they relate to
  what it's of: those a persona uses, those that solve a problem whoever
  uses them, or those in a feature, an area or an initiative.
