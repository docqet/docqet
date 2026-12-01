---
docqet: capability
id: payout-accounts
name: Payout accounts
description: >-
  People and partnerships each have one bank account their payouts go to,
  which they add, change, fix, remove, and see whether it can be paid.
stability: alpha
within: feature:getting-paid
solves:
  - problem:pay-cant-be-checked
  - problem:new-engineer-unsure-ready-or-paid
  - problem:partner-earnings-opaque
included-in: [initiative:mvp]
follows:
  - rule:one-payout-account-per-person
  - rule:a-partnerships-payout-account-is-its-own
  - rule:removing-a-payout-account
  - rule:seeing-whether-an-account-can-be-paid
  - rule:payout-accounts-stay-private-to-their-owner
  - rule:admins-see-only-payment-readiness
  - rule:limited-tokens-cant-reach-payout-accounts
uses: [concept:payout, concept:partnership]
---

## Includes

- Engineers add the bank account their payouts go to on the payments partner's
  form, and see what to fix if it can't be paid.
