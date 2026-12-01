---
docqet: component
id: gaps-page
name: Gaps page
description: >-
  Every open gap, `ui/src/pages/gaps/List.tsx`: one table, searched,
  filtered and ordered from the address.
within: component:ui
serves: [capability:open-gaps]
---

Each gap is scored where it scores highest, as the server gave it, within
the scope; nothing here rescores it for a narrower one. Grouping by area,
feature, initiative or persona is `ui/src/components/structure.tsx`, through
the capabilities each gap's risk shows on, or, for an open decision with no
rating, the capabilities of the docs it's on. The search, every
filter and the order are in the address, so a view can be linked to. The table
is `ui/src/components/risk/RiskList.tsx`, shared with the Decisions page.
One gap's own page is `ui/src/pages/gaps/View.tsx`, beside it, laid out
as an open decision's and a tradeoff's are, with
`ui/src/components/left/LeftDoc.tsx`: its trail, the gaps of its kind and
then itself; cards for its risk, what closing it would move and whether
anything is planned for it; About, then how its risk is worked out and where
the code marks it, each on a tab; and, in the rail every doc page has, the
docs it's on, under On, with what else it's related to.
