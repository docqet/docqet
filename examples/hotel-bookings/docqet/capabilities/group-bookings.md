---
docqet: capability
id: group-bookings
name: Book rooms for a group
description: >-
  Clerks hold several rooms at once for a group travelling together, under one
  name.
stability: prototype
within: feature:reservations
used-by: [persona:front-desk-clerk]
included-in: [initiative:busy-season]
follows:
  - rule:no-double-booking
  - rule:minimum-stay
uses: [concept:booking]
---
