---
docqet: capability
id: check-out
name: Check a guest out
description: >-
  Clerks check guests out on their departure day and take payment for anything
  still owed.
stability: ga
within: feature:front-desk
used-by: [persona:front-desk-clerk]
follows: [rule:closed-bills-dont-change]
uses: [concept:booking, concept:bill, concept:billed-stay]
---

## Includes

- Clerks see today's departures.

## Success

- The front desk closes the day with every departure settled.
