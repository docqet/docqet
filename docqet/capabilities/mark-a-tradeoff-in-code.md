---
docqet: capability
id: mark-a-tradeoff-in-code
name: Mark a tradeoff in code
description: >-
  Engineers mark where a tradeoff shows with a comment naming it, so nobody
  fixes deliberate code by mistake.
stability: prototype
within: feature:tradeoffs
used-by: [persona:engineer, persona:product-engineer]
included-in: [initiative:mvp]
uses: [concept:annotation, concept:tradeoff]
---

The comment is a `docqet:tradeoff` [annotation](../concepts/annotation.md).
Pointing code at what it implements or verifies is [pointing code at
docs](point-code-at-docs.md).
