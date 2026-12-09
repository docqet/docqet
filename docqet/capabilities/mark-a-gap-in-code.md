---
docqet: capability
id: mark-a-gap-in-code
name: Mark a gap in code
description: >-
  Engineers mark the place in the code where a gap shows with a comment naming
  it, instead of a bare TODO, so it's found from the gap and the gap from the
  code.
stability: prototype
within: feature:gaps
used-by: [persona:engineer, persona:product-engineer]
included-in: [initiative:mvp]
uses: [concept:annotation, concept:gap]
---

The comment is a `docqet:gap` [annotation](../concepts/annotation.md).
Pointing code at what it implements or verifies is
[pointing code at docs](point-code-at-docs.md).
