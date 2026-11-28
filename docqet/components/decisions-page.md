---
docqet: component
id: decisions-page
name: Decisions page
description: >-
  Decisions, `ui/src/pages/decisions`: every open decision in one table,
  searched, filtered and ordered from the address.
within: component:ui
serves: [capability:open-decisions]
---

It answers "what's still to decide?" Open decisions are here apart from
the gaps: they're the record of what's undecided, not work to do. Tradeoffs
aren't here for now; each is on the page of what it's on.

The table is `ui/src/components/risk/RiskList.tsx`, the same as the Gaps
page's. A decision that isn't rated has no risk, so it's "not rated" in each
part and comes last. A decision has no page of its own, so each links to the
page of what it's on, where it's read in full.
