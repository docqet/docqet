---
docqet: component
id: map-page
name: Map page
description: >-
  The map, `ui/src/pages/map`: every feature and capability as a card on a
  canvas, in its area, with a peek at whatever is clicked.
within: component:ui
serves: [capability:map]
---

It answers "how does it all fit together?" Cards sit where each browser last
left them, under a key per product, so the layout is a person's own and never
written to the docs. Clicking peeks rather than navigates, so the whole stays
in view while one part is read.

The cards are colored by one of readiness, maturity or exposure at a time,
each lens tinting every capability's row by its own and showing only its own
marks, so the canvas stays readable. The peek doesn't change with the lens:
it always shows all three side by side, the lens's picked out, since
readiness is worked out from the other two and only together do they say
whether something is early or at risk. A persona's card always shows their
readiness, whatever the lens.

A persona's peek lists the problems they have, the why behind what serves
them, which the canvas leaves out to stay readable.
