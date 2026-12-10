---
docqet: component
id: decisions-page
name: Decisions page
description: >-
  Decisions, `ui/src/pages/decisions`: every open decision in one table,
  searched, filtered and ordered from the address, and each one's own page.
within: component:ui
serves: [capability:view-decisions]
---

It answers "what's still to decide?" Open decisions are here apart from
the gaps: they're the record of what's undecided, not work to do. Tradeoffs
are chosen, not open, so they're on the Tradeoffs page.

It's a list, drawn by `ui/src/components/list/Listing.tsx`, since each
decision is read for its question: its risk mark leads each row. Its filters
and orders are the Gaps page's, from `ui/src/components/risk/RiskList.tsx`. A
decision that isn't rated has no risk, so it's "not rated" in each part and
comes last. Each links to its own page, `View.tsx`.

A decision's page is addressed by its ID, as
`?decision=who-goes-first`. Its page is laid out as a gap's is, with
`ui/src/components/left/LeftDoc.tsx`, with its risk and its Readiness each
on a tab of its own, and cards for its risk and what it holds back. One
that isn't rated says so, and what it holds up, never that it carries no
risk.
