---
docqet: capability
id: index-a-project
name: Index a project
description: >-
  Engineers and CI work out a project's state from its docs and annotations,
  at the working tree or any commit.
stability: prototype
within: feature:indexing
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
included-in: [initiative:mvp]
follows:
  - rule:location-means-nothing
  - rule:same-files-same-state
  - rule:nested-projects-are-separate
  - rule:docs-with-findings-still-index
uses: [concept:indexer, concept:state, concept:project]
---
