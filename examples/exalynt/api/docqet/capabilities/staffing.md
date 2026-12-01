---
docqet: capability
id: staffing
name: Staffing
description: >-
  Each scheduled block gets one engineer: an eligible engineer claims it from
  the client's shared queue, as [Claiming blocks](claiming-blocks.md) covers,
  or an admin assigns it.
stability: alpha
within: feature:block-delivery
solves: [problem:exceptions-hide-in-routine]
included-in: [initiative:mvp]
follows:
  - rule:listing-an-engineers-blocks
  - rule:claiming-staffs-the-block-directly
  - rule:claiming-requires-eligibility
  - rule:claims-must-fit-availability
  - rule:unclaiming-before-the-week-starts
  - rule:warned-before-stranding-another-block
  - rule:new-blocks-start-unstaffed
  - rule:exalynt-staff-assign-engineers
  - rule:only-capacity-managers-assign-engineers
  - rule:taking-an-engineer-off-a-block
  - rule:one-engineer-per-block
  - rule:assignment-requires-eligibility
  - rule:assignment-must-fit-availability
  - rule:engineers-are-never-overbooked
  - rule:admins-resolve-cross-team-conflicts
  - rule:no-claiming-an-assigned-block
  - rule:leaving-a-clients-teams-releases-its-upcoming-blocks
  - rule:late-claims-during-the-preferred-week
  - rule:lapsed-blocks-must-be-moved-first
  - rule:in-progress-blocks-cant-be-moved
uses:
  - concept:capacity-block
  - concept:shared-queue
  - concept:eligible-engineer
  - concept:preferred-week
  - concept:effective-availability
  - concept:team
---

## Includes

- Admins see capacity purchases, and upcoming and current assignments, across
  all clients and teams.
- Admins spot overbooked blocks, and blocks that are scheduled but unassigned.
- Admins reassign or unassign a scheduled block.
