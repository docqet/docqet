---
docqet: capability
id: check-in
name: Check a guest in
description: Clerks check guests in when they arrive and give them their room.
stability: beta
within: feature:front-desk
solves: [problem:guests-queue-at-the-desk, problem:room-given-to-two-guests]
follows: [rule:no-double-booking]
uses: [concept:booking, concept:room]
---

## Includes

- Clerks see today's arrivals.
- Clerks move a guest to another room for the rest of their stay.

## Success

- A guest with a booking is checked in within two minutes of reaching the desk.
