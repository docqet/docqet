---
docqet: gap
id: old-projects-stay
name: A renamed or moved project's old copy stays
kind: product
on: [capability:view-a-product, capability:apply-states]
impact: inconvenient
likelihood: expected
reach: some
description: >-
  After a project's ID or product changes, its old copy still shows beside
  the new one until someone clears it by hand. In one product, every doc both
  declare is a duplicate.
---

The server keeps each project by its product and its ID, and never removes
one, so one that's retired stays too. Nothing says it's out of date but the
commit it was last applied at.

Closing it takes a way to remove a project from the server, and a decision on
who may: everyone let in can send states today, and removing is harder to undo
for someone without the repository.
