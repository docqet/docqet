---
docqet: rule
id: description-at-most-200-characters
name: A description is at most 200 characters
uses: [concept:doc, concept:open-decision]
why: >-
  A description is the summary read wherever its doc is named, so it has to
  read at a glance. Anything more belongs in the body.
---

A doc's description, and an open decision's question, which stands in for
one, is at most 200 characters, counted as characters rather than bytes, with
the space around it left out. A concept's definition is held to it too: what
more the definition needs is said in its body. So whatever reads the docs can
show a description whole, wherever the doc is named. A longer one is a
finding that fails the check, which says to put the rest in the body.
