---
docqet: rule
id: declared-once
name: A product doc is declared in one project
kind: invariant
description: >-
  Each product doc is declared in one project of its product, so it says one
  thing, its level included. Other projects link to it, or contribute to a
  capability.
---

Two projects of a product declaring the same product doc is a `duplicate-id`
in each, until one of them is deleted or made a contribution, so there are no
copies to drift apart. A component, mechanism, gap or tradeoff is its
project's own, so two projects can each have one with the same ID.
