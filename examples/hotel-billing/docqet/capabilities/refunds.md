---
docqet: capability
id: refunds
name: Refund a guest
description: >-
  Clerks refund a guest what they've paid over their bill, before the bill
  closes.
stability: draft
within: feature:payments
used-by: [persona:front-desk-clerk]
follows: [rule:overpayments-are-refunded]
uses: [concept:payment, concept:bill, entry:card, entry:cash]
---
