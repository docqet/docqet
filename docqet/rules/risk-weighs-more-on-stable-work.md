---
docqet: rule
id: risk-weighs-more-on-stable-work
name: Risk weighs more on more stable work
kind: formula
description: >-
  Several capabilities' share at stake averages each one's, weighed by what
  its level declares, Prototype 15 to GA 100, so what's open on dependable
  work counts for more.
uses: [concept:exposure, concept:stability-level]
---

```text
share at stake = Σ (declared × each capability's share) ÷ Σ declared
exposure       = 100 × √(share at stake)
```

It weighs what each level declares, not what it earns, so meeting an
outcome never changes it, and closing a gap or answering a rated decision
always lowers it. Promoting a capability weighs what's open on it more, so
it can raise exposure: more people rely on it. An average is never above its
largest share, so it's never in a worse verdict than the most exposed
capability it counts.

A GA capability with a gap at 50 (25%) beside a Prototype with nothing open
is 100 × 25% ÷ 115 ≈ 22% at stake, an exposure of 47, tolerable. The other
way round, it's 3% at stake, an exposure of 18, acceptable.
