---
docqet: gap
id: migrations-only-go-forward
name: Migrations have no down step
kind: technical
on: [mechanism:deployment]
affects: [outcome:reliability/ga/recovery]
impact: damaging
likelihood: possible
reach: all
description: >-
  Migrations have no down step, so undoing a release that changed the schema
  means restoring the database from the night before.
---
