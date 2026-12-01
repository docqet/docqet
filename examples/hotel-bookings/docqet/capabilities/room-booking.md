---
docqet: capability
id: room-booking
name: Room booking
description: Clerks book a free room for a guest's stay.
stability: beta
within: feature:reservations
solves: [problem:room-given-to-two-guests]
follows:
  - rule:no-double-booking
  - rule:minimum-stay
  - rule:same-day-turnover
uses: [concept:booking, concept:room]
---

## Includes

- Clerks see which rooms are free for a stay.
- Clerks move a booking to new dates.

## Success

- The front desk stops keeping the paper diary alongside the app.
