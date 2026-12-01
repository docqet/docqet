---
docqet: component
id: server
name: Server
description: >-
  `docqet serve`: the API that takes and hands back applied states, kept in
  SQLite.
is: archetype:service
serves:
  - capability:applying
  - capability:api-reference
  - capability:product-view
  - capability:readiness
  - capability:steps
  - capability:initiative-scope
  - capability:problems
  - capability:constraints
  - capability:personas
  - capability:overview
  - capability:choices
  - capability:language
  - capability:how-its-built
  - capability:seeing-findings
  - capability:rubric
---

How it works is in [Storage](../../docs/architecture/storage.md) and
[the server's API](../../docs/architecture/api.md).
