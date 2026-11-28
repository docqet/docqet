---
docqet: capability
id: feature-scope
name: Some features at a time
description: >-
  Everyone sees the product through some of its features, alone or with an
  initiative, areas or personas, with every figure, from maturity and
  readiness to its steps, counting only what's in them.
stability: prototype
within: feature:where-it-stands
uses: [concept:feature, concept:area, concept:initiative, concept:persona]
gaps:
  - id: not-in-the-cli
    name: The command can't narrow by feature
    impact: inconvenient
    likelihood: certain
    reach: few
    description: >-
      Only the UI and the API narrow everything to some features. The
      command's reads can't, so what someone sees there and in a terminal
      can differ.
---

Choosing features keeps the capabilities in them. Chosen with anything
else, only what's in all of it stays. The personas who stay are those with
a problem something left in solves. How it's built, what was chosen on
purpose and what's wrong in the docs narrow as they do by area.

Anyone looking at one feature can see everything through it alone, and
take it out again once they do.
