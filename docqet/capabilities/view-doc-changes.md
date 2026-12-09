---
docqet: capability
id: view-doc-changes
name: View how docs changed
description: >-
  Engineers and agents see how a project's docs changed between commits, and
  the history of any doc.
stability: prototype
within: feature:changes
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
uses: [concept:trailer]
---

`docqet diff` compares the project's docs at two points, commits, branches,
tags, what's staged or the working tree, and says what changed in Docqet's
words: docs added and removed, capabilities changing level, evidence gained
and lost, and findings made and fixed. It reads git and keeps nothing, so
history needs no setup.

## Includes

- How docs changed between two points, on the command line.
- The history of one doc over time.
- Commits saying what a doc, gap or decision they removed became, with
  [trailers](../concepts/trailer.md), so history can follow it.
