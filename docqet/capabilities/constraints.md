---
docqet: capability
id: constraints
name: For each constraint it keeps to
description: >-
  Everyone sees what the software must keep to that nobody on the team
  chose, such as laws, contracts and facts, the problems each bounds,
  everything that respects each, and how far along and how ready the
  capabilities they bear on are, with the constraints nothing respects yet,
  and those a problem's solution doesn't say it keeps to, shown as such.
stability: prototype
within: feature:who-it-helps
solves: [problem:unclear-what-to-rely-on, problem:intent-in-peoples-heads, problem:decisions-made-blind]
included-in: [initiative:why-first-class]
follows:
  - rule:drafts-claim-nothing
uses: [concept:constraint, concept:readiness, concept:maturity]
decisions:
  - id: unaddressed-constraints-in-readiness
    topic: Unaddressed constraints in readiness
    question: >-
      A problem shows each constraint nothing solving it says it keeps to,
      but that doesn't change its readiness or show among its steps.
      Should an unaddressed constraint lower the problem's readiness, as a
      gap would, and show as a step, respecting it?
    impact: inconvenient
    likelihood: expected
    reach: some
---
