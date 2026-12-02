---
docqet: component
id: check
name: Check
description: >-
  Makes the findings a state shows on its own, so the command line and the
  server check states the same way.
within: component:engine
serves:
  - capability:check-for-findings
  - capability:apply-states
  - capability:record-a-persona
  - capability:record-a-problem
  - capability:record-a-constraint
  - capability:record-an-area
  - capability:record-a-feature
  - capability:record-a-capability
  - capability:record-an-initiative
  - capability:record-a-rule
  - capability:record-a-concept
  - capability:record-a-mechanism
  - capability:record-a-component
  - capability:record-an-archetype
  - capability:record-a-gap
  - capability:record-a-tradeoff
  - capability:record-a-decision
---

How it works is in [Indexing](../../docs/architecture/indexing.md#findings).
