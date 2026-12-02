---
docqet: capability
id: view-the-rubric
name: View the rubric
description: >-
  Everyone sees what each stability level expects of a capability, from the
  stability rubric built into `docqet`.
stability: prototype
within: feature:stability
included-in: [initiative:mvp]
solves: [problem:no-shared-sense-of-enough]
uses: [concept:rubric, concept:stability-level]
---

People and agents read it from the command line with `docqet rubric`, and
in the UI, on a page of its own: pick a level to see what it means, then
what it expects of each quality, with how meeting each outcome might look
and what may be overengineering. A capability's page shows only where that
capability stands against its own level, and links to the rubric's page
for the rest: that's [what its level claims](view-level-claims.md).
