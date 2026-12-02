---
docqet: capability
id: write-docs
name: Write docs beside the code
description: >-
  Engineers write what their software is meant to do as small Markdown docs
  in its repository, changed in the same commit as the code: what every doc
  keeps to, whatever it records.
stability: prototype
within: feature:docs
included-in: [initiative:mvp]
solves: [problem:intent-in-peoples-heads, problem:docs-drift-from-code, problem:docs-slow-every-change]
follows:
  - rule:links-read-as-sentences
  - rule:location-means-nothing
  - rule:links-point-toward-why
  - rule:docs-hold-nothing-private
  - rule:ignored-files-arent-read
  - rule:docs-hold-no-presentation
uses: [concept:doc, concept:link, concept:project]
---

The format is defined by Docqet's [concepts](../areas/intent-as-code.md),
with an example project of every shape in [examples](../../examples/).

## Includes

- Leaving files out of a project with a `.docqetignore`, such as docs that
  show example annotations.
