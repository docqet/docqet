---
docqet: capability
id: shape-intention-into-docs
name: Shape intention into docs
description: >-
  Agents work with a person to turn what they have in mind, from one doc to
  a whole area, into docs that say who it's for, why, what it does and how,
  and write only what that person accepts.
stability: prototype
within: feature:agents
used-by: [persona:coding-agent]
follows: [rule:inferred-intent-needs-a-person]
---

Agents do it with the kit's
[`docqet-docs-shape` skill](../../kit/skills/docqet-docs-shape/SKILL.md), when a person
asks for it.

## Includes

- Hearing the idea out in the person's own words, whatever it starts from: a
  feature, a rule, a screen, or a solution.
- Finding what's already declared that it might be, change or touch, so it
  changes the docs that are there rather than declaring them again, and
  noticing the gaps it closes and the open decisions it answers.
- Saying it back in Docqet's terms: a sketch of the docs it would be, from
  who it's for to how it's built, each marked new, existing or changed, and
  as the person's or suggested, with why anything moved from where they put
  it.
- Asking what the story is missing, a few questions at a time, each with a
  recommendation, and suggesting personas, problems and rules they didn't
  mention, which count only once they accept them.
- Checking the docs tell one story before any are written: every capability
  in a feature, every feature solving a problem, every problem naming who
  has it, and each thing said once.
- Proposing the docs as they'd be written, in batches, and writing only
  what's accepted, with the questions left open recorded as decisions.
- Technical docs only where the code can't say it, and only when the person
  wants them.
