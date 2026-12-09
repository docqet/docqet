---
docqet: capability
id: see-one-thing-on-a-map
name: See one thing on a map
description: >-
  Whoever is reading about one thing can see it on a map of its own: it at
  the center, everything it's related to around it, and how each is
  related, without leaving it.
stability: prototype
within: feature:map
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
uses: [concept:link]
---

It's for any doc that has a page of its own, and looks and works as the
whole map does, slimmed down to that one thing and what's around it. What it's
related to is grouped by kind, such as its problems or its gaps, each group
joined to it by a line saying how they're related, read from it, such as a
persona who has problems or a gap that's on a capability. What's within something,
or holds it, and the gaps, tradeoffs and open decisions on it, are among
them, though the whole map shows those differently or not at all. What it's
related to in the problem space and the product sits on one side of it, and
how it's built, the work and the risks on the other.

Things on it can be moved and the view zoomed, but none of it is kept: it
opens tidy each time. It opens with a closer look at the thing itself, as the whole map gives
whatever is picked on it, and picking anything else on it looks closer at
that instead, leading on to its own page.
It doesn't follow relationships past the first: the whole map does that.
