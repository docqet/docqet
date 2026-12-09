---
docqet: rule
id: maturity-is-earned
name: Maturity is earned outcome by outcome
kind: formula
description: >-
  A capability's maturity is what the outcomes its level expects earn, each
  level's rise split across them, so a known shortfall shows in how far along
  it is.
uses: [concept:maturity, concept:rubric, concept:stability-level]
---

Each level adds to a capability's maturity: Prototype 15%, Alpha 20%, Beta
25% and GA 40%, so 15%, 35%, 60% and 100% with everything met. Each level's
rise is split evenly across the outcomes first expected at that level that
the capability's level still expects.

- **An outcome is unmet**, and earns nothing, when a gap or open decision on
  the capability, or on what it's built on, affects it, rated or not.
- **An outcome a tradeoff affects counts as met**: someone weighed it and
  chose. So does one held on trust.
- **The rules and constraints a capability follows are one outcome**,
  `outcome:functionality/alpha/holds-its-rules`, which nobody names. It's
  unmet when a gap on the capability, or on what it's built on, affects any
  of them, and costs its share once, however many there are.

A capability's declared maturity is what its level gives with every outcome
met. Its band is the quarter it falls in, once rounded: Experimental from
0%, Emerging from 25%, Promising from 50% and Established from 75%.
