---
docqet: capability
id: guide-an-agent
name: "Guide an agent's change"
description: >-
  Coding agents read a capability's level, rules, gaps and decisions before
  changing its code, and keep its docs and annotations current in the same
  change.
stability: prototype
within: feature:agents
used-by: [persona:coding-agent]
included-in: [initiative:mvp]
follows: [rule:nothing-only-an-agent-can-do, rule:inferred-intent-needs-a-person]
---

## Includes

- Installing the kit where each agent the project uses reads it, adding and
  removing agents, updating the kit, and removing it entirely.
- Listing the agents it supports.
- Leaving the kit's own example annotations out of the project, so they
  aren't read as its own.
- Seeing which agents it's installed for, and whether it's the kit the
  installed Docqet would write.
- Checking, in CI, that the installed kit is current.
- Sending the agent to [Docqet's guide](decide-what-to-write.md) whenever it
  decides whether to write a doc, which, how to write it, or whether one
  still stands. The kit says how to work, and the guide what to write.
