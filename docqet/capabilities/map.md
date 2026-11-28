---
docqet: capability
id: map
name: The map
description: >-
  Everyone sees every feature and capability on one canvas, in its area, with
  the personas each serves, and how each relates to the rest.
stability: prototype
within: feature:seeing-it-whole
solves:
  - problem:unclear-what-to-rely-on
  - problem:intent-in-peoples-heads
  - problem:newcomers-cant-find-their-way
  - problem:no-shared-picture-of-how-its-built
included-in: [initiative:why-first-class]
uses: [concept:area, concept:feature, concept:capability, concept:persona, concept:problem]
gaps:
  - id: no-technical-layer
    name: How it's built isn't on it
    impact: inconvenient
    likelihood: certain
    reach: some
    description: >-
      Components, their archetypes and the big components they're within
      can't be shown, so the map stops at what the product does and never
      reaches how it's built.
  - id: no-lens
    name: Nothing lights up what's in a problem, persona or initiative
    impact: inconvenient
    likelihood: certain
    reach: most
    description: >-
      Picking a problem, persona or initiative doesn't light up everything in
      it across features, so seeing what serves one means reading every card.
tradeoffs:
  - id: problems-off-the-canvas
    name: Problems aren't drawn on the canvas
    description: >-
      Problems aren't cards on the map. Personas link straight to the
      capabilities that serve them, worked out through the problems those
      solve, and a persona's peek lists their problems.
    benefit: >-
      The map stays readable: drawn on it, problems and the lines through
      them were too much.
    drawback: >-
      The canvas alone can't show which problem each capability answers, or
      which problems nothing answers yet; that takes a persona's peek or a
      problem's page.
---
