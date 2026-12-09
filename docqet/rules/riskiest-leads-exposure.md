---
docqet: rule
id: riskiest-leads-exposure
name: A capability's exposure is led by its riskiest gap or decision
kind: formula
description: >-
  What a capability has at stake is its riskiest gap's or decision's share,
  the rest filling some of what's left of that one's band, so one serious risk
  reads as serious.
uses: [concept:exposure, concept:risk]
---

Only started capabilities have anything at stake, and only rated decisions
count. The rest fill what's left of the riskiest one's verdict band by their
own shares, so more risks never read as a worse verdict than any of them
earned:

```text
riskiest + (top of its band − riskiest) × (1 − (1 − share₂) × (1 − share₃) × …)
```

The top of a band is the share at 32.5 for `acceptable`, 66.5 for
`tolerable`, and all of it for `unacceptable`. Its exposure is that share on
risk's scale. With nothing open on it, nothing is at stake.

A capability with a gap at 70 (49%) and another at 50 (25%) has
49% + 51% × 25% ≈ 62% at stake, an exposure of 79.
