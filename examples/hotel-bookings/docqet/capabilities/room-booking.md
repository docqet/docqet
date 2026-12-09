---
docqet: capability
id: room-booking
name: Book a room
description: Clerks book a free room for a guest's stay.
stability: beta
within: feature:reservations
used-by: [persona:front-desk-clerk]
follows:
  - rule:no-double-booking
  - rule:minimum-stay
  - rule:same-day-turnover
uses: [concept:booking, concept:room]
---

## Includes

- Clerks see which rooms are free for a stay.
- Clerks book a room for a guest on the phone, as they would at the desk.

## Success

- The front desk stops keeping the paper diary alongside the app.
