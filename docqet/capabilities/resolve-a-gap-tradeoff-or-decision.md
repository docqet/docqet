---
docqet: capability
id: resolve-a-gap-tradeoff-or-decision
name: Resolve a gap, tradeoff or decision
description: >-
  Agents help a person choose what becomes of a gap, tradeoff or open
  decision: the directions they could take and what each would change, a
  recommendation, and, once they choose, what it became.
stability: prototype
within: feature:agents
used-by: [persona:coding-agent]
included-in: [initiative:mvp]
follows: [rule:inferred-intent-needs-a-person]
---

Agents do it when a person asks for it, with the kit's skill for each:
[`docqet-gap-resolve`](../../kit/skills/docqet-gap-resolve/SKILL.md),
[`docqet-tradeoff-evaluate`](../../kit/skills/docqet-tradeoff-evaluate/SKILL.md)
and [`docqet-decision-make`](../../kit/skills/docqet-decision-make/SKILL.md).

## Includes

- Choosing what to resolve, from the work at hand or the risk each gap and
  decision counts on, when the person hasn't named one.
- A choice not written down yet, that came up in the work, weighed before
  it's made.
- Gathering what bears on it: what it's on and affects, what names it, the
  gaps, tradeoffs and decisions beside it, the code it marks and where the
  choice would land, why it was written, and, in a product, what the other
  projects say.
- Saying what the docs and code already assume, whether it's what it says it
  is, and whether it's really one.
- Two to four directions, from those each kind can take: closing a gap by
  one approach or another, accepting it, narrowing it, or finding it isn't
  one, or finding it's an open question; keeping, reversing or questioning a
  tradeoff; answering or narrowing a decision; and not yet, with what that keeps costing. Each with the docs it
  becomes, what happens to what it affects, what it means for the code, what
  it rules out and how hard it is to undo, who it reaches, and the questions
  it opens, then a recommendation.
- Writing only the direction the person chooses, in their words, in one
  change: what it became, the item changed or deleted with its annotations,
  what it affected, and annotations on code that already holds to it. A gap
  to close by building stays until the code is built.
- A plan for the building a choice needs, in the conversation, when the
  person asks for one. Building it is separate work.
- A partial choice narrowing the item to what's left, and one left open
  carrying the options found, when the person wants that.
