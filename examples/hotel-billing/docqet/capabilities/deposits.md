---
docqet: capability
id: deposits
name: Deposits
description: The software takes a deposit on the guest's card when a stay is booked.
stability: beta
within: feature:payments
solves:
  - problem:late-cancellations-leave-rooms-empty
  - problem:guests-billed-more-than-they-owe
follows:
  - rule:deposit-is-the-first-night
  - rule:deposit-counts-towards-the-bill
  - rule:card-numbers-are-never-kept
uses: [concept:payment, concept:bill]
decisions:
  - id: long-stays
    topic: Long stays
    question: Is a week's stay still secured by one night's deposit?
---

## Includes

- Clerks see whether a stay's deposit has been paid.
- Clerks take a deposit again when the guest's card was declined.
