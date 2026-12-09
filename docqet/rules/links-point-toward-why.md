---
docqet: rule
id: links-point-toward-why
name: Every link points toward why
kind: invariant
description: >-
  A link is written in the more concrete doc and names the more general one,
  so each link has one place to be written: the doc that changes when it does.
uses: [concept:link]
---

Across the spaces that's toward why: code to technical docs, to product
docs, to problem docs, skipping a space when there's nothing between. Within
a space it's up: a capability is within a feature, a feature within an area,
and a component within a bigger component. Keeping links true is one edit to
one file, and nobody has to remember which side holds it.

A link can name which of the writing doc's own parts it holds through: a
feature solves a problem through some of its capabilities. That's part of
the link toward why, written and changed with it, not a link down.

So product docs never link to technical docs, and stay true however the
software is built, and problem docs never link to product docs, and stay true
whatever solves them. Docqet works out every reverse link, so each doc shows
both directions.
