---
docqet: rule
id: same-files-same-state
name: The same files always give the same state
kind: invariant
description: >-
  Indexing the same files always gives the same state, so every reader gets
  the same answer from one commit, and the server's history can be rebuilt
  from the repository.
---

The commit and the time a state was indexed at are recorded beside it, not
worked out from anything else.
