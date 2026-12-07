---
docqet: component
id: tradeoffs-page
name: Tradeoffs page
description: >-
  Tradeoffs, `ui/src/pages/tradeoffs`: every tradeoff in one list, searched,
  filtered and grouped from the address, and each one's own page.
within: component:ui
serves: [capability:view-tradeoffs]
---

It answers "what did we choose on purpose, and what did it cost?" A tradeoff
carries no risk, so it has none of the risk filters the Gaps and Decisions
pages share. It's a list, drawn by `ui/src/components/list/Listing.tsx`: grouped by what
each tradeoff is on, or by kind, or by the area, feature, initiative or
persona it's for through `ui/src/components/structure.tsx`, and narrowed by
kind, by whether an open decision has reopened it and by whether its benefit
is written down. The search, the filters, the order and the page are in the
address.

One tradeoff's page, `View.tsx`, is laid out as a gap's and an open
decision's are, with `ui/src/components/left/LeftDoc.tsx`: above its tabs,
its benefit beside its drawback; on About, what was chosen; where the code
marks it, on a tab of its own; and, in the rail, the docs it's on, under On, with what else
it's related to. It has no figures unless an open decision has reopened it. The pages
of what tradeoffs are on list them on a tab in the same list, its items
drawn by `ui/src/components/Tradeoffs.tsx`, less the doc whose page it is.
