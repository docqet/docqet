---
docqet: rule
id: docs-with-findings-still-index
name: A project with findings in its docs still has a state
kind: invariant
description: >-
  Findings never stop a project being indexed, so one mistake hides nothing
  else the docs say. Only a project that can't be read at all, such as one
  with no docqet.yaml, has none.
---

Its findings are shown beside what's right.
