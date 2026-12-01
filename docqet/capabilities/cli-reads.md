---
docqet: capability
id: cli-reads
name: Looking up intention
description: >-
  Engineers and agents look up what a capability, rule or gap says, and how
  ready it is, while they work, from the working tree or a commit, without
  leaving the terminal.
stability: prototype
within: feature:keeping-current
solves:
  - problem:intent-in-peoples-heads
  - problem:agents-guess-intention
  - problem:docs-slow-every-change
  - problem:thread-lost-switching-hats
follows: [rule:nothing-only-an-agent-can-do]
---

Today it's `docqet show` and `docqet list`. Agents work only through commands,
so for them this is the only way to read the intention.
