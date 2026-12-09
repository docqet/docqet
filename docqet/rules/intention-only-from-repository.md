---
docqet: rule
id: intention-only-from-repository
name: Intention changes only in the repository
kind: invariant
description: >-
  Intention changes only in the repository, where it's reviewed with the code.
  The server is never edited, so its history can always be rebuilt from the
  repository.
---

The server keeps what's observed of each project, its applied states and the
results sent for them. Nothing edits a persona or a gap on the server, and
nothing will.
