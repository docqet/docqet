---
docqet: rule
id: description-at-most-200-characters
name: A description is at most 200 characters
kind: product
description: >-
  A doc's description, or a decision's question in its place, is at most 200
  characters, so it reads whole, at a glance, wherever its doc is named.
uses: [concept:doc, concept:open-decision]
---

It's counted as characters rather than bytes, with the space around it left
out. A concept's definition is held to it too: what more the definition needs
is said in its body. A longer one is a finding that fails the check, which
says to put the rest in the body.
