---
docqet: gap
id: promoting-can-lower-a-roll-up
name: Promoting can lower a roll-up's readiness
kind: product
on: [capability:view-readiness, capability:find-the-next-step]
affects: [rule:promoting-never-lowers-readiness]
impact: inconvenient
likelihood: possible
reach: some
description: >-
  A capability's own readiness never drops when it's promoted, but a
  feature's or area's can, since promoting gives the capability more weight
  among the rest.
---

A feature with a GA capability, nothing open on it, and a Prototype with a
certain damaging gap reaching everyone is 78.75% mature with 25% at stake,
59% ready. Promoting the Prototype to Alpha, with nothing else changed, makes
it 78.3% mature with 33% at stake, 52% ready: the promoted capability weighs
3 instead of 2, so what's at stake on it counts for more, and its 35% pulls
the average down from 78.75%.

Maturity alone can drop the same way, whenever the promoted capability
earns less than the average of the rest.
