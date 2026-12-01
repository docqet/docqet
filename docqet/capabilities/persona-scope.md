---
docqet: capability
id: persona-scope
name: What serves some personas
description: >-
  Everyone sees the product through what serves some of its personas, alone
  or with an initiative, areas or features, with every figure, from maturity
  and readiness to its steps, counting only that.
stability: prototype
within: feature:where-it-stands
uses: [concept:persona, concept:problem, concept:initiative]
gaps:
  - id: not-in-the-cli
    name: The command can't narrow by persona
    impact: inconvenient
    likelihood: certain
    reach: few
    description: >-
      Only the UI and the API narrow everything to what serves some
      personas. The command's reads can't, so what someone sees there and
      in a terminal can differ.
decisions:
  - id: how-much-of-a-capability-counts-for-a-persona
    topic: How much of a capability counts for a persona
    question: >-
      A capability that solves one of a persona's problems and another
      persona's too stays whole, with all its gaps, even those only the
      other persona would feel. Should it, or should what serves a persona
      count only what bears on their problems?
---

A capability stays when it solves a problem one of the personas chosen
has. The problems that stay are only theirs, and the personas only those
chosen, even one nothing serves yet, unless an initiative, areas or
features chosen with them leave them out. How it's built, what was chosen
on purpose and what's wrong in the docs narrow as they do by area.

Anyone looking at one persona can see everything through what serves them
alone, and take them out again once they do.
