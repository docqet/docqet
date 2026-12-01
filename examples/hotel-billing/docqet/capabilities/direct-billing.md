---
docqet: capability
id: direct-billing
name: Direct billing
description: >-
  Clerks move a guest's bill to their company's account at check-out, so the
  guest leaves without paying.
stability: alpha
within: feature:company-accounts
solves:
  - problem:settling-up-holds-guests-up
  - problem:guests-queue-at-the-desk
  - problem:company-debts-go-unwatched
follows:
  - rule:credit-limit
  - rule:only-named-guests
uses: [concept:bill, concept:company-account]
---
