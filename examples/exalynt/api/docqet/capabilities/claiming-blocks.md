---
docqet: capability
id: claiming-blocks
name: Claiming blocks
description: >-
  Engineers see their weeks on My Schedule beside what their team's clients
  have scheduled that nobody's on, and claim the blocks that fit their
  availability, or unclaim one until its week starts.
stability: beta
within: feature:block-delivery
solves: [problem:taking-on-work-blind]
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

- Engineers see their upcoming and current blocks, for any client.
- Engineers see their weeks a month at a time, each with their availability and
  the blocks they're on. What doesn't fit their availability shows too, greyed,
  with why.
- Engineers see what each block would earn them once it's fulfilled, by the
  Engineer Share in their agreement and the block's payout basis.
- Engineers see what's expected of them that week before claiming a block.
- Engineers claim a block late, after its preferred week has started.
- Before claiming, engineers see any other block that week the claim would leave
  with nobody who can take it, and can claim anyway.
- Engineers unclaim a block whether they claimed it or an admin put them on it.
  It goes back to the client's shared queue.
