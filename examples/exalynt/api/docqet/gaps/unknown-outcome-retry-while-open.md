---
docqet: gap
id: unknown-outcome-retry-while-open
name: Unclear purchase retry safe only while open
kind: product
on: [capability:capacity-purchasing]
affects: [rule:retrying-a-purchase-never-charges-twice]
impact: inconvenient
likelihood: unlikely
reach: few
description: >-
  If it can't be told whether a purchase went through, the client is told so,
  and trying again can't charge twice, but only while that attempt is still
  open. Closing it, or reloading, starts a new purchase.
---
