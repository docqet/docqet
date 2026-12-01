---
docqet: gap
id: one-scope-per-permission
name: Only one scope per permission
kind: product
on: [capability:roles]
impact: inconvenient
likelihood: possible
reach: few
description: >-
  A permission can be given only one scope when editing a role, though several
  are allowed. Saving a role's permissions keeps only the widest, so own and
  team becomes team, and someone on no team loses their own reach. That
  happens when a role with a permission given several scopes is saved in the
  app.
---
