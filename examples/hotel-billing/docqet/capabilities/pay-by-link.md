---
docqet: capability
id: pay-by-link
name: Pay by link
description: >-
  Guests pay their bill by card from a link the hotel sends them, without
  coming to the desk.
stability: alpha
within: feature:payments
solves: [problem:settling-up-holds-guests-up, problem:guests-queue-at-the-desk]
follows:
  - rule:card-numbers-are-never-kept
  - rule:closed-bills-dont-change
uses: [concept:payment, concept:bill]
---

## Includes

- Clerks send a guest a link to pay what they owe.
