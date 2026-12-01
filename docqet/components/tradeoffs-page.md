---
docqet: component
id: tradeoffs-page
name: Tradeoffs page
description: >-
  Tradeoffs, `ui/src/pages/tradeoffs`: every tradeoff in one list, searched,
  filtered and grouped from the address, and each one's own page.
within: component:ui
serves: [capability:choices]
---

It answers "what did we choose on purpose, and what did it cost?" A tradeoff
carries no risk, so it isn't in the risk table the Gaps and Decisions pages
share: the list is grouped by what each tradeoff is on, or by kind, or by the
area, feature, initiative or persona it's for through `ui/src/components/structure.tsx`,
and narrowed by kind and by whether an open decision has reopened it. The
search, the filters and the order are in the address.

One tradeoff's page, `View.tsx`, is laid out as a gap's and an open
decision's are, with `ui/src/components/left/LeftDoc.tsx`: what it's on,
in its trail, what was chosen, its drawback beside its benefit, and what
it's related to in the rail. The pages
of what tradeoffs are on still list them in place, with `TradeoffRows`, each
opening to its own page.
