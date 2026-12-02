---
docqet: feature
id: getting-paid
name: Getting paid
description: >-
  Paying the people who earned from each block: the engineer on it, their team
  lead and their teammates, each by their own Engineer Agreement.
within: area:pay
solves:
  - problem:pay-cant-be-checked
  - problem: problem:taking-on-work-blind
    through: [capability:earnings]
  - problem: problem:new-engineer-unsure-ready-or-paid
    through: [capability:payout-accounts]
  - problem: problem:partner-earnings-opaque
    through: [capability:payout-accounts, capability:payouts]
  - problem: problem:money-moves-unchecked
    through: [capability:payouts]
---

Each week's payouts are seen by an admin before they're sent, and go out once
the admin releases them. An earning that can't be paid is held, with what needs
fixing, and a failed payout is sent again.
