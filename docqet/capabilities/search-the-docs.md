---
docqet: capability
id: search-the-docs
name: Search the docs
description: >-
  Everyone finds any project or doc, gap, tradeoff or decision across the
  product by a word in it, and opens the one they want.
stability: alpha
within: feature:search
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
uses: [concept:doc, concept:product]
---

Results are grouped by kind, such as features or gaps, the kind with the best
match first. Within a kind, those whose name matches come first, then those
whose description does, then the rest.

A search finds a doc with every word searched for somewhere in it, in any
order, ignoring case and punctuation, so "what its for" finds "What it's for
is repeated". A word part-typed still matches.

Every project's contribution to a doc counts. A concept's
confusions, a tradeoff's benefit and drawback and a decision's question are
searched with the rest of its text. Searching within one list, such as the
gaps, is part of [viewing gaps](view-gaps.md).
