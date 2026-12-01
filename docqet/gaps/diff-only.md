---
docqet: gap
id: diff-only
name: Only diff is built
kind: product
on: [capability:changes]
impact: inconvenient
likelihood: certain
reach: most
description: >-
  `docqet diff` compares two points, but `docqet log` and `docqet history`
  aren't built, so following one thing through every commit means diffing
  commit by commit.
---
