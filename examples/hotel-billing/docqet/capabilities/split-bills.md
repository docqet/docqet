---
docqet: capability
id: split-bills
name: Split bills
description: >-
  Clerks split a bill between guests sharing a room, or move charges onto
  another guest's bill.
stability: prototype
within: feature:guest-bills
solves: [problem:guests-billed-more-than-they-owe]
follows: [rule:moving-charges-keeps-the-total]
uses: [concept:bill, concept:charge]
decisions:
  - id: evenly-or-by-charge
    question: Do guests split evenly, or charge by charge?
---
