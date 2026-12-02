---
docqet: feature
id: payments
name: Payments
description: >-
  Getting paid for stays, before the guest arrives and while they're here.
within: area:billing
solves:
  - problem: problem:late-cancellations-leave-rooms-empty
    through: [capability:deposits]
  - problem: problem:guests-billed-more-than-they-owe
    through: [capability:deposits, capability:refunds]
  - problem: problem:settling-up-holds-guests-up
    through: [capability:pay-by-link]
  - problem: problem:guests-queue-at-the-desk
    through: [capability:pay-by-link]
---
