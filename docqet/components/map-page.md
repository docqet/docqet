---
docqet: component
id: map-page
name: Map page
description: >-
  The map, `ui/src/pages/map`: every feature and capability as a card on a
  canvas, in its area, with the personas above them and a peek at whatever
  is clicked.
within: component:ui
serves: [capability:view-the-map, capability:see-one-thing-on-a-map]
---

It answers "how does it all fit together?" Cards sit where each browser last
left them, under a key per product, so the layout is a person's own and never
written to the docs. Clicking peeks rather than navigates, so the whole stays
in view while one part is read.

The cards are colored by one of readiness, maturity or exposure at a time,
each tinting every capability's row by its own and showing only its own
marks, so the canvas stays readable. It's how things are shown, not which,
so it's called what the map is colored by, never a scope. The peek doesn't
change with it: it always shows all three side by side, the one the map is
colored by picked out, since readiness is worked out from the other two and
only together do they say
whether something is early or at risk. A capability's maturity is its
stability level, so its peek calls that one Stability. A persona's card always shows their
readiness, whatever the map is colored by.

A persona's peek lists the problems they have, the why behind what serves
them, then the features and capabilities they use, which their readiness
counts, and the features that serve them, whoever uses those.

The map has one view: personas in rows above the areas, and features in
their areas' regions, their capabilities as rows and the concepts those use
as chips. Only the projects showing and the filters fit the canvas again.
What it's colored by is kept in the browser under a key per product, as the
layout is. Lines are drawn by the canvas between anchors, a card or a
capability's row in one, from what's hovered or being dragged (dashed), so
they follow a card as it moves, and what the peek has open (solid). On the
map they join personas and the capabilities they use, from `used-by`. A
phone has no hover, so only what's open draws them. `kinds.ts` holds how
each kind of doc relates to the others, which a doc's own map and what a
peek says relates it to the page both read. What the peek says about each
kind is `src/components/peek/`, shared with the doc's own map and the peek
over a doc's page.
