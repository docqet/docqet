---
docqet: feature
id: closing-the-day
name: End of day
description: >-
  Making each day's takings final, and handing them to the hotel's accounts.
within: area:finance
solves:
  - problem: problem:takings-rekeyed-by-hand
    through: [capability:accounting-export]
  - problem: problem:takings-late-and-moving
    through: [capability:daily-takings, capability:night-audit]
  - problem: problem:closing-the-day-takes-the-night
    through: [capability:night-audit]
---
