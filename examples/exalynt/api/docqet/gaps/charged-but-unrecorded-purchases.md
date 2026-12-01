---
docqet: gap
id: charged-but-unrecorded-purchases
name: Charged purchases can go unrecorded
kind: product
on: [capability:billing]
impact: inconvenient
likelihood: unlikely
reach: few
description: >-
  A purchase that was charged but not recorded has no invoice or blocks with
  Exalynt until it's retried, and the payment provider's updates about it are
  ignored, since Exalynt has no record of the invoice. If it can't be retried,
  it's sorted out by hand with the payment provider.
---
