---
docqet: capability
id: checking
name: Checking
description: >-
  Engineers and CI see the findings in a project's docs and annotations, each
  with where to fix it.
stability: prototype
within: feature:keeping-current
solves: [problem:docs-drift-from-code]
follows:
  - rule:docs-with-findings-still-index
  - rule:no-evidence-isnt-a-finding
uses: [concept:finding]
---

Today it's `docqet check`.
