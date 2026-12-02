---
docqet: feature
id: paying-for-capacity
name: Paying for capacity
description: >-
  Charging clients for the capacity they buy, with the right tax and any
  discount they've been given.
within: area:billing
solves:
  - problem: problem:engineering-starts-slowly
    through: [capability:billing]
  - problem: problem:vendor-bills-hard-to-keep-up-with
    through: [capability:billing]
  - problem: problem:exceptions-hide-in-routine
    through: [capability:billing]
  - problem: problem:agreed-terms-applied-by-hand
    through: [capability:client-coupons]
---
