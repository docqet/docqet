---
docqet: capability
id: check-for-findings
name: Check for findings
description: >-
  Engineers and CI see the findings in a project's docs and annotations, each
  with where to fix it.
stability: prototype
within: feature:findings
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
included-in: [initiative:mvp]
follows:
  - rule:docs-with-findings-still-index
  - rule:description-at-most-200-characters
uses: [concept:finding]
---
