---
docqet: constraint
id: client-code-stays-with-the-client
name: A client's code stays in its own repository
source: Client confidentiality, and Exalynt's security and privacy rules
why: >-
  A client's source code is theirs. Holding a copy of it, or passing it
  through, takes on its security and legal risk: a leak, a licence, or code
  that was never ours to keep.
---

Nothing that serves a team from outside its repository fetches, stores or
passes on the source code in it. It can know where something is in the code,
a file and its lines, but never what's written there. Reading the code is
between the person reading it and the repository, with their own access to
it.

The docs written beside the code to say what it's for aren't covered: they're
written to be shared with the team.
