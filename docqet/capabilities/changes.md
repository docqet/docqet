---
docqet: capability
id: changes
name: Changes
description: >-
  Engineers and agents see how a project's docs changed between commits, and
  the history of any doc.
stability: prototype
within: feature:keeping-current
solves: [problem:docs-drift-from-code, problem:why-it-changed-is-lost, problem:thread-lost-switching-hats]
uses: [concept:trailer]
---

Today it's `docqet diff`, with `docqet log` and `docqet history` to come.

## Includes

- Commits saying what a doc, gap or decision they removed became, with
  [trailers](../concepts/trailer.md), so history can follow it.
