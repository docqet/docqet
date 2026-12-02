---
docqet: capability
id: check-for-findings
name: Check for findings
description: >-
  Engineers and CI see the findings in a project's docs and annotations, each
  with where to fix it.
stability: prototype
within: feature:findings
included-in: [initiative:mvp]
follows:
  - rule:docs-with-findings-still-index
  - rule:no-evidence-isnt-a-finding
uses: [concept:finding]
---

Today it's `docqet check`.
