---
docqet: gap
id: links-into-other-projects
name: Links into another project are findings
kind: product
on: [capability:check-for-findings]
impact: inconvenient
likelihood: certain
reach: some
description: >-
  In a product of several projects, a doc that names a rule, concept or
  feature defined in another project is reported as a finding, since
  `--product` isn't built and the check sees only this project. A team reusing
  another project's IDs gets a failing check it can't fix.
---
