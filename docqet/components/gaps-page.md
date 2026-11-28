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

Each gap is scored where it scores highest, as the server gave it, through
the lenses; nothing here rescores it for a narrower scope. The search, every
filter and the order are in the address, so a view can be linked to. The table
is `ui/src/components/risk/RiskList.tsx`, shared with the Decisions page.
One gap's own page is `ui/src/pages/gaps/View.tsx`, beside it.
