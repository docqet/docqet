---
docqet: capability
id: apply-states
name: Apply states
description: >-
  CI sends each commit on the main branch to the team's server, and the server
  keeps its state and checks it again.
stability: prototype
within: feature:sharing
solves:
  - problem:knowledge-stuck-in-the-repository
  - problem:teams-accounts-disagree
follows:
  - rule:one-client-per-server
  - rule:intention-only-from-repository
  - rule:applying-twice-changes-nothing
  - rule:same-findings-everywhere
uses: [concept:state, concept:finding]
---

Today it's `docqet apply`.
