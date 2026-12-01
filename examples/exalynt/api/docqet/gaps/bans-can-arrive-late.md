---
docqet: gap
id: bans-can-arrive-late
name: Bans can arrive late or out of order
kind: product
on: [capability:access-tokens]
affects: [rule:bans-suspend-a-persons-tokens]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  A ban can arrive late or out of order: a banned user's tokens work until
  word of it arrives. An older update arriving after the ban undoes it until
  the next update or a sync, and nothing runs the sync on a schedule, so that
  could be a long time. An update that doesn't mention a ban leaves it alone.
---
