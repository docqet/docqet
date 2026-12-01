---
docqet: rule
id: card-numbers-are-never-kept
name: Card numbers are never kept
uses: [concept:payment]
respects: [constraint:card-scheme-security-rules]
why: >-
  Holding card numbers would put the hotel under the card schemes' security
  audits, which a small hotel can't take on.
---

The hotel never stores a guest's card number. Only the payment provider holds
it.
