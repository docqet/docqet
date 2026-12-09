---
docqet: rule
id: card-numbers-are-never-kept
name: Card numbers are never kept
kind: invariant
description: >-
  The hotel never stores a guest's card number, only its payment provider
  does, since keeping them brings audits a small hotel can't take on.
uses: [concept:payment]
respects: [constraint:card-scheme-security-rules]
---
