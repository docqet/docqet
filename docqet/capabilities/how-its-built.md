---
docqet: capability
id: how-its-built
name: How it's built
description: >-
  Engineers see each mechanism and component, the capabilities relying on it,
  and its technical gaps, worst first.
stability: prototype
within: feature:exploring
solves: [problem:intent-in-peoples-heads, problem:planned-and-built-drift-apart, problem:no-shared-picture-of-how-its-built]
included-in: [initiative:why-first-class]
uses: [concept:mechanism, concept:component, concept:archetype]
gaps:
  - id: mechanisms-and-components-unlinked
    name: A mechanism doesn't say which components carry it out
    impact: inconvenient
    likelihood: certain
    reach: some
    description: >-
      Someone reading a mechanism can't see which components take part in
      it, nor from a component which mechanisms it takes part in, since the
      docs don't link the two. Today it's only in each body's prose.
---
