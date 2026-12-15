---
docqet: rule
id: client-code-stays-with-the-client
name: A client's code stays in its own repository
kind: product
description: >-
  Nothing serving a team from outside its repository fetches, stores or passes
  on the code in it, since holding a client's code takes on its security and
  legal risk.
source: Client confidentiality, and Exalynt's security and privacy rules
---

It can know where something is in the code, a file and its lines, but never
what's written there. Reading the code is between the person reading it and
the repository, with their own access to it. A client's source code is
theirs: a copy risks a leak, a licence, or code that was never ours to keep.

The docs written beside the code to say what it's for aren't covered: they're
written to be shared with the team.
