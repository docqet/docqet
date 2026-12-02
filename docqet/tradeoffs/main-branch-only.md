---
docqet: tradeoff
id: main-branch-only
name: Main branch only
kind: product
on: [feature:sharing]
description: >-
  Only commits on the main branch are applied. A branch is never stored.
benefit: >-
  The server holds one line of states per project: the one people rely on.
drawback: >-
  Work on a branch can't be seen on the server, only by whoever has it,
  previewing it on their own machine.
---
