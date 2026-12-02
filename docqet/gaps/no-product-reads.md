---
docqet: gap
id: no-product-reads
name: No reads across a product's projects
kind: product
on: [capability:guide-an-agent]
impact: inconvenient
likelihood: expected
reach: some
description: >-
  The kit's commands read one project, so in a product of several projects an
  agent checks another project's docs by running them in its folder, and
  `--product` isn't there to reuse another project's IDs or find
  contradictions.
---
