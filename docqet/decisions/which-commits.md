---
docqet: decision
id: which-commits
name: Which commits
kind: product
on: [capability:apply-states]
question: >-
  Does `docqet apply` index every commit, or only the head of each push? Every
  commit gives the finest record and should be cheap, since indexing only
  reads docs and searches for annotations. If it isn't on a large repository,
  the head of each push would do.
---
