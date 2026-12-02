---
docqet: decision
id: access-to-other-repositories
name: Access to a product's other repositories
kind: product
on:
  - problem:shared-intent-copied-per-repository
  - capability:contribute-to-a-shared-doc
affects:
  - gap:links-into-other-projects
  - gap:reads-only-this-project
question: >-
  Can someone working in one of a product's repositories, a person or an
  agent, be without access to the others, such as on a client's team that
  can read only its own? If so, that's a constraint: seeing and checking
  against the rest of the product can't rely on reading the other
  repositories, only on what they've chosen to share. If not, reading them
  directly is enough.
---
