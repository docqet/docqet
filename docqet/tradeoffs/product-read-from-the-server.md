---
docqet: tradeoff
id: product-read-from-the-server
name: The rest of the product is read from the server
kind: product
on: [capability:contribute-to-a-shared-doc, capability:see-each-projects-part]
description: >-
  --product reads the product's other projects as the server last applied
  them, from their main branches, and this project from its working tree.
benefit: >-
  Works for someone who can read only their own repository, as
  constraint:not-every-repository-readable requires, with no checkout of the
  others.
drawback: >-
  A change in another project shows only once it's merged and applied, and
  without a server there's no --product.
---

When the server can't be reached, `--product` reads the copies it kept in
`.docqet/product/` and says how old they are.
