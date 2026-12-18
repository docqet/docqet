---
docqet: capability
id: pay-by-link
name: Pay by link
description: >-
  Guests pay their bill by card from a link the hotel sends them, without
  coming to the desk.
stability: alpha
within: feature:payments
used-by: [persona:guest]
follows:
  - rule:card-numbers-are-never-kept
  - rule:closed-bills-dont-change
uses: [concept:payment, concept:bill, entry:card]
---

## Includes

- Clerks send a guest a link to pay what they owe.
