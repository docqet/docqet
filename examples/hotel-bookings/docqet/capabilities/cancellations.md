---
docqet: capability
id: cancellations
name: Cancel a booking
description: >-
  Clerks cancel a booking when a guest's plans change, and the guest is
  refunded what the cancellation policy allows.
stability: alpha
within: feature:reservations
solves: [problem:late-cancellations-leave-rooms-empty]
follows:
  - rule:free-cancellation-window
  - rule:late-cancellation-fee
uses: [concept:booking]
---

## Includes

- Clerks tell a guest what they'd be refunded if they cancelled now.
