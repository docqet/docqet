---
docqet: rule
id: riskiest-leads-exposure
name: A capability's exposure is led by its riskiest gap or decision
kind: formula
description: >-
  What a capability has at stake stays within its riskiest gap's or
  decision's band, each taking its share of what's left of that band, so many
  small risks never read as a serious one.
uses: [concept:exposure, concept:risk]
---

Only started capabilities have anything at stake, and only rated decisions
count. The riskiest sets the band: its verdict is the capability's, and the
top of that band is the most it can have at stake. Every gap and rated
decision on it, the riskiest included, takes its share of what's left of
that band:

```text
top × (1 − (1 − share₁ ÷ top) × (1 − share₂ ÷ top) × …)
```

The top of a band is the share at 32.5 for `acceptable`, 66.5 for
`tolerable`, and all of it for `unacceptable`. One alone is its own share.
Each takes something, so closing any of them lowers it, and however many
acceptable ones there are, it stays acceptable. Its exposure is that share
on risk's scale. With nothing open on it, nothing is at stake.

Two gaps at 20 put 6.5% at stake, an exposure of 25. Ten put 10.5%, an
exposure of 32, still acceptable. A gap at 70 (49%) and another at 50 (25%)
put 1 − 51% × 75% ≈ 62% at stake, an exposure of 79.
