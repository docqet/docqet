---
docqet: gap
id: depends-on-scalars-page
name: Depends on Scalar's page structure
kind: technical
on: [component:api-docs]
impact: inconvenient
likelihood: possible
reach: all
description: >-
  The script that adds stability marks depends on Scalar's page structure. A
  Scalar release can stop the marks, rings and overview from appearing, with
  no error.
---

The page loads `@scalar/api-reference` from jsdelivr without a version, and
nothing tests the rendered page.
