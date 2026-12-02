---
docqet: decision
id: which-commits
name: Which commits
kind: product
on: [capability:apply-states]
question: >-
  Does the server keep a state for every commit on the main branch, or only
  for the last commit of each push? Every commit gives the finest record. If
  that turns out too slow on a large repository, the last of each push would
  do.
---
