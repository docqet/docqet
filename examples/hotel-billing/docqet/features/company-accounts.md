---
docqet: feature
id: company-accounts
name: Company accounts
description: >-
  Billing companies for their staff's stays, so the guests don't pay
  themselves.
within: area:finance
solves:
  - problem:company-debts-go-unwatched
  - problem: problem:settling-up-holds-guests-up
    through: [capability:direct-billing]
  - problem: problem:guests-queue-at-the-desk
    through: [capability:direct-billing]
---
