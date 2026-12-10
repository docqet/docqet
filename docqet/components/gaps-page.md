---
docqet: component
id: gaps-page
name: Gaps page
description: >-
  Every open gap, `ui/src/pages/gaps/List.tsx`: one table, searched,
  filtered and ordered from the address.
within: component:ui
serves: [capability:view-gaps]
---

Each gap is scored where it scores highest, as the server gave it, within
the scope; nothing here rescores it for a narrower one. Grouping by area,
feature, initiative or persona is `ui/src/components/structure.tsx`, through
the capabilities each gap's risk shows on, or, for an open decision with no
rating, the capabilities of the docs it's on. The search, every
filter, the order and the page are in the address, so a view can be linked to. The rows
are drawn by `ui/src/components/list/Listing.tsx`, as every list is, as a table:
its columns, filters and orders are in `ui/src/components/risk/RiskList.tsx`,
whose filters and orders the Decisions page shares.
One gap's own page is `ui/src/pages/gaps/View.tsx`, beside it, laid out
as an open decision's and a tradeoff's are, with
`ui/src/components/left/LeftDoc.tsx`: its trail, the Gaps list and then
itself; cards for its risk and what it holds back, the strictest level
that waits on it; About, then how its risk is worked out, its Readiness
(the outcomes it leaves unmet, and what closing it would add to each
readiness it changes, since that depends on whose readiness is in view)
and where the code marks it, each on a tab; and, in the rail every doc
page has, the docs it's on, under On, with what else it's related to.
