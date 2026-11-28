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

Decisions have no IDs, so a decision's page is addressed as the server tells
decisions apart: the doc it's on and where it is among that doc's, as
`?decision=capability:waitlist#0`. Adding, removing or reordering that doc's
decisions can move it to another address, so a link to one isn't stable
across edits. Its page is laid out as a gap's is, with
`ui/src/components/left/LeftPage.tsx` and its risk with
`ui/src/components/risk/RiskProfile.tsx`, or why it has none when it isn't
rated.
