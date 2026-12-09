---
docqet: component
id: map-page
name: Map page
description: >-
  The map, `ui/src/pages/map`: every feature and capability as a card on a
  canvas, in its area, the other kinds chosen in lanes around them, with a
  peek at whatever is clicked.
within: component:ui
serves: [capability:view-the-map, capability:choose-what-the-map-shows]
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
counts, and the features that serve them, whoever uses those. A persona's
lines can be drawn to either: what they use, from `used-by`, or what serves
them, through their problems. Each label says which, with its definition.

What it shows is `kinds` in the address, such as
`kinds=persona:problems,problem:personas`: each kind showing, with the
relationship it draws lines for after a colon. With none, it shows the
default preset. How features are grouped is `group`, `project`,
`initiative` or `none`, and by area when it's left out. `stack=cards`, with features and
capabilities both showing, makes each feature with capabilities a region
holding their cards, in place of its card; a feature with none stays a card.
Feature cards drop their concept chips while concepts are cards. None of these
changes where the canvas is looking: only the projects showing and the filters fit
it again. Areas are only ever regions, never a kind to
show. A component with parts is a region rather than a card, nested as deep
as its parts go, and lines, hovering and the peek treat the region as the
component. `kinds.ts` holds every kind, its relationships and the
presets, and the menu, the lines, the fading and the peek all read it. Lines
are drawn by the canvas between anchors, a card or a capability's row in
one, from what's hovered or being dragged (dashed), so they follow a card as it moves, and what the peek has open (solid). A
phone has no hover, so only what's open draws them. What the peek says
about each kind is `src/components/peek/`, shared with the doc's own map and
the peek over a doc's page.
