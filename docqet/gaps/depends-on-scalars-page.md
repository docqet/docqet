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
  The script that adds stability marks depends on Scalar's page structure.
  Updating our copy of Scalar can stop the marks, rings and overview from
  appearing, with no error.
---

The copy is of one version, so they can only break when someone updates it.
Nothing tests the rendered page, so whoever does has to look at it, as
[Updating Scalar](../../docs/architecture/api-docs.md#updating-scalar) says.
