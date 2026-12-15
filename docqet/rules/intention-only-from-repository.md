---
docqet: rule
id: intention-only-from-repository
name: Intention changes only in the repository
kind: product
description: >-
  Intention changes only in the repository, where it's reviewed with the code.
  No doc is ever edited on the server, so every state can be rebuilt from the
  repository.
---

The server keeps what's observed of each project: its applied states, the
results sent for them, and the feedback its users give. The team sorts that
feedback there, since it isn't intention. Nothing edits a persona or a gap on
the server, and nothing will.
