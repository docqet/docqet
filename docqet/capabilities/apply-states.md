---
docqet: capability
id: apply-states
name: Apply states
description: >-
  CI sends the last commit of each push that changes a project to the team's
  server, and the server keeps its state and checks it again.
stability: alpha
within: feature:sharing
used-by: [persona:engineer, persona:product-engineer]
included-in: [initiative:mvp]
follows:
  - rule:intention-only-from-repository
  - rule:applying-twice-changes-nothing
  - rule:same-findings-everywhere
  - rule:client-code-stays-with-the-client
uses: [concept:state, concept:finding]
---
