---
docqet: capability
id: view-doc-changes
name: View how docs changed
description: >-
  Engineers and agents see how a project's docs changed between commits, and
  the history of any doc.
stability: draft
within: feature:changes
solves: [problem:docs-drift-from-code, problem:why-it-changed-is-lost, problem:thread-lost-switching-hats]
uses: [concept:trailer]
---

Nothing builds it yet. `docqet diff` and the trailer check once did, and were
taken out so the MVP tracks nothing over time. Docs and annotations are
still in git, so history can be worked out once this is built.

## Includes

- Commits saying what a doc, gap or decision they removed became, with
  [trailers](../concepts/trailer.md), so history can follow it.
