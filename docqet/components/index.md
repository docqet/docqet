---
docqet: component
id: index
name: Index
description: >-
  Reads a project's docs and annotations, and works out its state: each doc's
  entry, evidence, reverse links, and the findings only files show.
within: component:engine
serves:
  - capability:index-a-project
  - capability:write-docs
  - capability:point-code-at-docs
  - capability:record-a-persona
  - capability:record-a-problem
  - capability:record-an-area
  - capability:record-a-feature
  - capability:record-a-capability
  - capability:record-an-initiative
  - capability:record-a-rule
  - capability:record-a-concept
  - capability:record-an-entry
  - capability:record-a-mechanism
  - capability:record-a-component
  - capability:record-an-archetype
  - capability:record-a-gap
  - capability:record-a-tradeoff
  - capability:record-a-decision
  - capability:mark-a-gap-in-code
  - capability:mark-a-tradeoff-in-code
---

How it works is in [Indexing](../../docs/architecture/indexing.md).

It opens only the files that are the project's, one at a time, so what a folder
holds beside them, such as another project's files, adds next to nothing to
what indexing takes. The files are handed to it: `api/internal/git` reads a
commit's from git as they're opened.
