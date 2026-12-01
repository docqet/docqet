---
docqet: capability
id: room-status
name: Room status
description: >-
  Housekeepers mark rooms clean or dirty, so the front desk knows which are
  ready.
stability: prototype
within: feature:housekeeping
solves: [problem:arrivals-wait-for-rooms]
included-in: [initiative:busy-season]
uses: [concept:room]
decisions:
  - id: as-they-go-or-after
    question: >-
      Will housekeepers update a room's status as they go, or at the end
      of their round?
---

## Includes

- Clerks see which rooms are ready for arriving guests.
