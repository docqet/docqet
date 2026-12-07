---
docqet: gap
id: reads-only-this-project
name: Reads only this project's files, or its product's last applied
kind: product
on: [capability:look-up-a-doc, capability:guide-an-agent]
impact: inconvenient
likelihood: certain
reach: some
description: >-
  Docs are looked up from the working tree or a commit. --product adds the
  rest of the product as the server last applied it, but nothing reads this
  project as the server has it.
---

`--remote` and `--project` aren't built: reading this project as the server
applied it, or another project of the product on its own, means checking out
its repository. Someone who can't read that repository can see it only
through `--product`.
