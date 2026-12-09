---
docqet: rule
id: links-read-as-sentences
name: Every link reads as a plain sentence
kind: invariant
description: >-
  Each link field is named for the relationship, from the doc that writes it,
  so read with the two docs' names it's a sentence anyone could follow,
  without a glossary.
uses: [concept:link]
---

A feature *solves* a problem *through* capabilities; a capability is
*within* a feature, *follows* a rule and *uses* a concept; a problem is *felt
by* personas; a component *serves* capabilities. Read aloud: "Book a room
follows no double-booking." A link that says more about itself, such as how
a feature solves a problem, says it in plain words beside the link.

A new link field is named the same way: one plain word, or a short phrase,
never a technical term. Links are how people who don't read code learn what
relates to what.
