---
docqet: capability
id: look-up-a-doc
name: Look up a doc
description: >-
  Engineers and agents look up what a capability, rule or gap says, and how
  ready it is, while they work, from the working tree, without leaving the
  terminal.
stability: prototype
within: feature:docs
used-by: [persona:engineer, persona:product-engineer, persona:coding-agent]
included-in: [initiative:mvp]
follows: [rule:nothing-only-an-agent-can-do]
---

For agents, this is the only way to read the intention.

The stability rubric's qualities and expected outcomes are looked up the same
way, as `quality:<id>` and `outcome:<quality>/<level>/<id>`, though no
project declares them: they're built into `docqet`. An outcome says which
capabilities' levels expect it, where it stands for each, and the gaps,
tradeoffs, decisions and mechanisms that bear on it.
