---
docqet: rule
id: readiness-is-maturity-less-at-stake
name: Readiness is maturity less what's at stake
kind: formula
description: >-
  A capability's readiness is what it earns less the share at stake in it,
  and several's is the average of theirs, so it reads as what's left of 100%
  once what's missing is taken off.
uses: [concept:readiness, concept:maturity, concept:exposure]
---

```text
a capability's readiness  = earned × (1 − its share at stake)
several capabilities'     = the average of each one's readiness
```

Read from 100%, it's what's left once three things are taken off, each
averaged across the started capabilities it counts:

- **Levels to go**: 100 less what each level declares: Prototype 85,
  Alpha 65, Beta 40, GA 0.
- **Outcomes unmet**: what each level declares, less what it earns.
- **At stake**: what each earns × its share at stake.

They add up to what's missing, so readiness is 100% with every started
capability at GA, every outcome met and nothing open. It's rounded to a
whole percentage. Its band is the quarter it falls in: unready from 0%,
partial from 25%, viable from 50% and ready from 75%.

A Beta capability earning 54% with 23% at stake is 100 − 40 − 6 − 12.4 ≈ 42%
ready, partial. A GA capability earning 100% with nothing open, beside a
Prototype earning 15% with a gap at 50, is (100 + 15 × 75%) ÷ 2 ≈ 56% ready:
100 − 42.5 levels to go − 1.9 at stake.
