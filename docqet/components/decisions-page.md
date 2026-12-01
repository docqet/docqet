---
docqet: component
id: decisions-page
name: Decisions page
description: >-
  Decisions, `ui/src/pages/decisions`: every open decision in one table,
  searched, filtered and ordered from the address, and each one's own page.
within: component:ui
serves: [capability:open-decisions]
---

It answers "what's still to decide?" Open decisions are here apart from
the gaps: they're the record of what's undecided, not work to do. Tradeoffs
are chosen, not open, so they're on the Tradeoffs page.

The table is `ui/src/components/risk/RiskList.tsx`, the same as the Gaps
page's. A decision that isn't rated has no risk, so it's "not rated" in each
part and comes last. Each links to its own page, `View.tsx`.

A decision's page is addressed by its ID, as
`?decision=capability:waitlist#who-goes-first`. Its page is laid out as a gap's is, with
`ui/src/components/left/LeftDoc.tsx`, with its risk on a tab of its own. One
that isn't rated says so, and what it holds up, never that it carries no
risk.
