---
docqet: tradeoff
id: migrations-before-start
name: Migrations run while the old release serves
kind: technical
on: [mechanism:deployment]
description: >-
  Migrations run before the new image starts, while the old one is still
  serving, rather than stopping the app for each release.
benefit: Releases don't take the front desk offline.
drawback: >-
  The running code has to work with the new schema for a minute, so a column
  is added a release before it's used, and removed a release after the code
  stops reading it.
---
