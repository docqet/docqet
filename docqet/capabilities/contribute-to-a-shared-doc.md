---
docqet: capability
id: contribute-to-a-shared-doc
name: Contribute to a shared doc
description: >-
  Engineers and agents link to the docs another project of the product
  declares, and say what their project does towards its capabilities,
  without declaring them again.
stability: prototype
within: feature:products
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
included-in: [initiative:mvp]
follows: [rule:declared-once, constraint:not-every-repository-readable]
uses: [concept:product, concept:project, concept:contribution]
---

## Includes

- A contribution says a project's part of another project's capability.
- Annotations name another project's capability, rule or constraint, and
  become its evidence.
- A part that falls short of the capability's level is a gap on it.
- `docqet check` passes with links to docs declared elsewhere, as advisory
  findings, and `docqet check --product` settles them against the rest of the
  product on the server.
