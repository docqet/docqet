---
docqet: rule
id: docs-hold-nothing-private
name: Docs never hold anything private
kind: invariant
description: >-
  No doc holds a secret, a real person's details or real client data, since
  docs are committed with the code and go everywhere the repository does, for
  good.
uses: [concept:doc]
---

Personas are invented people, and examples use made-up data.
