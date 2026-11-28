---
docqet: capability
id: initiative-scope
name: Seeing work by initiative
description: >-
  Everyone sees one initiative on its own, everything that's part of any
  initiative, or everything that's part of none, with every figure, from
  maturity and readiness to steps, counting only what's showing.
stability: prototype
within: feature:where-it-stands
solves: [problem:unclear-what-helps-most]
uses: [concept:initiative]
tradeoffs:
  - id: any-and-none-are-reserved
    name: Any and none are reserved
    description: >-
      What's part of any initiative and what's part of none are asked for by
      the words `any` and `none`, where one initiative is asked for by its
      ID.
    benefit: >-
      Addresses and commands stay short and say what they show, with one
      place to choose by initiative rather than several that could disagree.
    drawback: >-
      An initiative whose ID is `any` or `none` can't be shown on its own.
---

Everything narrows with it, not only the figures: the personas, problems
and constraints, the mechanisms and components something left in relies
on, what was chosen on purpose, and what's wrong in the docs. Through one
initiative, no other initiative shows or is named, and opening one offers
to look through it instead.
