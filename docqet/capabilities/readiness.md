---
docqet: capability
id: readiness
name: Maturity and readiness
description: >-
  Everyone sees how far along each feature, area and project is, how ready
  it is to rely on, and what drags it down: capabilities at lower levels, and
  the gaps and rated open decisions on them.
stability: prototype
within: feature:where-it-stands
solves: [problem:unclear-what-to-rely-on, problem:unclear-what-helps-most, problem:planned-and-built-drift-apart, problem:decisions-made-blind]
follows:
  - rule:drafts-claim-nothing
uses: [concept:maturity, concept:band, concept:readiness, concept:risk, concept:exposure]
---

## Includes

- Every page with a readiness says, beside each of its figures, what
  causes it, and links to why: readiness as maturity less exposure, with
  the step that would raise it most; maturity as its capabilities by level;
  and exposure as each capability's riskiest gap or rated decision, the one
  adding most first.
- A capability's page lists everything open on it as a share of the most
  its level could be exposed to, the riskiest picked out as what its
  exposure comes from, and says when another ties it.
