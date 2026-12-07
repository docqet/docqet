---
docqet: capability
id: answer-a-decision
name: Answer a decision
description: >-
  Agents help a person answer an open decision: the directions they could
  take and what each would change, a recommendation, and, once they choose,
  what the answer became in its place.
stability: prototype
within: feature:agents
included-in: [initiative:mvp]
follows: [rule:inferred-intent-needs-a-person]
---

Agents do it with the kit's
[`docqet-decide` skill](../../kit/skills/docqet-decide/SKILL.md), when a person
asks for it.

## Includes

- Choosing which decision to answer, from the work at hand or the risk each
  counts on, when the person hasn't named one.
- Gathering what bears on it: what it's on and affects, the gaps, tradeoffs
  and decisions beside it, the code where the answer would land, why it was
  asked, and, in a product, what the other projects say.
- Saying what the docs and code already assume, and whether it's really one
  question.
- Two to four directions, each with the docs it becomes, what happens to the
  gaps, tradeoffs and outcomes it affects, what it means for the code, what
  it rules out and how hard it is to undo, who it reaches, and the questions
  it opens, then a recommendation.
- Writing only the direction the person chooses, in their words: what it
  became, what it affected, annotations on code that already holds to it,
  and the decision's file deleted, in one change.
- A partial answer narrowing the decision to what's left, and a decision
  left open carrying the options found, when the person wants that.
