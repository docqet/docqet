---
docqet: gap
id: reads-only-this-project
name: Reads only this project's files
kind: product
on: [capability:look-up-a-doc, capability:guide-an-agent]
impact: inconvenient
likelihood: certain
reach: some
description: >-
  Docs are looked up from the working tree or a commit, but not from what the
  server has applied, or across the rest of the product. In a product of
  several projects, people and agents read another project's docs from its
  own folder, and can't reuse its IDs or see where projects contradict each
  other.
---
