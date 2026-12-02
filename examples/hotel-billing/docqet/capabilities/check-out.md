---
docqet: capability
id: check-out
name: Check a guest out
description: >-
  Guests settle their bill as they leave, so nothing is left owing once
  they've gone.
stability: alpha
within: feature:front-desk
follows: [rule:closed-bills-dont-change]
uses: [concept:bill, concept:billed-stay]
---

## Includes

- Clerks see a departing guest's bill, with every night and charge on it.
- Clerks take payment for the balance, and close the bill.
