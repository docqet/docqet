---
docqet: rule
id: riskiest-leads-exposure
name: A capability's exposure is led by its riskiest gap or decision
uses: [concept:exposure, concept:risk]
why: >-
  So one serious risk reads as serious, and more of them add to it without
  ever reading as a worse verdict than any of them earned.
---

What a started capability has at stake is its riskiest gap's or rated
decision's share, and the rest fill some of what's left of that one's
verdict band, by their own shares:

```text
riskiest + (top of its band − riskiest) × (1 − (1 − share₂) × (1 − share₃) × …)
```

The top of a band is the share at 32.5 for `acceptable`, 66.5 for
`tolerable`, and all of it for `unacceptable`. Its exposure is that share on
risk's scale. With nothing open on it, nothing is at stake.

A capability with a gap at 70 (49%) and another at 50 (25%) has
49% + 51% × 25% ≈ 62% at stake, an exposure of 79.
