---
docqet: capability
id: scheduling
name: Scheduling
description: >-
  Clients schedule each block into a week that has room, against what the
  engineers on their organization's teams offer, and can move it to another
  week, or take it back out, until that week starts.
stability: beta
within: feature:block-delivery
solves:
  - problem:engineering-starts-slowly
  - problem:work-ignores-the-business-calendar
  - problem:exceptions-hide-in-routine
included-in: [initiative:mvp]
follows:
  - rule:scheduling-comes-before-work
  - rule:unscheduled-blocks-reserve-no-room
  - rule:room-comes-from-assigned-teams
  - rule:clients-of-a-team-share-room
  - rule:no-scheduling-into-a-full-week
  - rule:clients-move-blocks-until-the-week-starts
  - rule:clients-unschedule-blocks-until-the-week-starts
  - rule:last-in-first-out-with-an-exact-fit-first
  - rule:only-what-cant-fit-comes-out
  - rule:weeks-are-never-overbooked
  - rule:exalynt-can-move-lapsed-blocks
  - rule:starting-means-work-has-begun
  - rule:the-preferred-week-is-a-target
uses:
  - concept:capacity-block
  - concept:preferred-week
  - concept:shared-queue
  - concept:eligible-engineer
  - concept:team
---

## Includes

- Clients see each block's preferred week, its assigned engineer if there is
  one, and that engineer's team.
- The software takes an engineer off a block the client takes back out of its
  week.
- Admins move a block's preferred week.
