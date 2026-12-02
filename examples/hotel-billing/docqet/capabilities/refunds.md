---
docqet: capability
id: refunds
name: Refund a guest
description: >-
  Clerks refund a guest what they've paid over their bill, before the bill
  closes.
stability: draft
within: feature:payments
solves: [problem:guests-billed-more-than-they-owe]
follows: [rule:overpayments-are-refunded]
uses: [concept:payment, concept:bill]
---
