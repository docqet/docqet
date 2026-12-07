---
docqet: feature
id: front-desk
name: Front desk
description: Welcoming guests when they arrive and settling up when they leave.
within: area:guest-stays
solves:
  - problem: problem:guests-queue-at-the-desk
    how: Clerks find a stay at once, and check its guests in or out in a few steps.
  - problem: problem:room-given-to-two-guests
    how: Clerks are shown the booking for a room before they give a guest its key.
    through: [capability:check-in]
  - problem: problem:guests-leave-owing
    how: Clerks take payment for anything still owed as they check a guest out.
    through: [capability:check-out]
  - problem: problem:settling-up-holds-guests-up
    how: Clerks settle the whole bill in one payment, and company guests leave without paying.
    through: [capability:check-out]
---
