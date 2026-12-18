---
docqet: rule
id: maturity-is-earned
name: Maturity is earned outcome by outcome
kind: product
description: >-
  A capability earns what its level declares, less each unmet outcome's share
  of what's left, so a known shortfall shows in how far along it is, and
  costs more the further along it is.
uses: [concept:maturity, concept:rubric, concept:stability-level]
---

Each level declares a maturity: Prototype 15%, Alpha 35%, Beta 60% and GA
100%. Each outcome has a share: its level's rise (15, 20, 25 or 40) split
evenly across every outcome first expected at that level, out of what that
level declares. So each of Prototype's 6 has 1/6, each of Alpha's 16 3.6%,
each of Beta's 27 1.5%, and each of GA's 24 1.7%.

```text
earned = declared × (1 − share of an unmet outcome) × (1 − share of the next) × …
```

- **An outcome is unmet** when a gap or open decision on the capability, or
  on what it's built on, affects it, rated or not.
- **An outcome a tradeoff affects counts as met**: someone weighed it and
  chose. So does one held on trust, and one the capability's level no longer
  expects.
- **The rules a capability follows are one outcome**, with those its area
  follows for every feature in it:
  `outcome:functionality/alpha/holds-its-rules`, which nobody names. It's
  unmet when a gap on the capability, or on what it's built on, affects any
  of them, and costs its share once, however many there are.

An unmet outcome takes a share of what the capability's level declares, so
the same shortfall costs more the further along the capability is:
"Holds to its rules" unmet costs 1.25 points on Alpha, 2.1 on Beta and 3.6
on GA, and one of Prototype's outcomes costs 2.5 on a Prototype and 16.7 on
GA. Each unmet outcome takes only part of what's left, so promoting always
earns something, even when every outcome the new level expects is unmet.

A capability's declared maturity is what its level gives with every outcome
met. Its band is the quarter it falls in, once rounded: Experimental from
0%, Emerging from 25%, Promising from 50% and Established from 75%.
