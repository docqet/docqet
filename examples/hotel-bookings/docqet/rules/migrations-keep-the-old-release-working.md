---
docqet: rule
id: migrations-keep-the-old-release-working
name: A migration never breaks the release still running
kind: technical
description: >-
  A column is added a release before the code uses it, and removed a release
  after the code stops reading it, since the old release is still serving
  guests while a migration runs.
---
