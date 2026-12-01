---
docqet: gap
id: shared-tables-unprotected
name: Shared tables lack row-level security
kind: technical
on: [mechanism:row-level-security]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  Shared tables have no row-level security, `users` above all, as staff names
  appear across organizations: a query there that forgets to filter can read
  every user's name and email.
---
