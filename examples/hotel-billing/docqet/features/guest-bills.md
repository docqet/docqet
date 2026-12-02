---
docqet: feature
id: guest-bills
name: Guest bills
description: Keeping an accurate record of what each guest owes during their stay.
within: area:billing
solves:
  - problem: problem:guests-leave-owing
    through: [capability:city-tax, capability:extra-charges]
  - problem:guests-billed-more-than-they-owe
---
