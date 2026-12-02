---
docqet: capability
id: waitlist
name: Waitlist a guest
description: >-
  Clerks put a guest on a waitlist when every room is taken, and offer them
  the first room that frees up for their stay.
stability: draft
within: feature:reservations
solves: [problem:full-nights-turn-guests-away]
included-in: [initiative:busy-season]
follows: [rule:no-double-booking]
uses: [concept:booking, concept:room]
---

## Includes

- Clerks see who is waiting for each night.
