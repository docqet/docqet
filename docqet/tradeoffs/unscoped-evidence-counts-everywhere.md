---
docqet: tradeoff
id: unscoped-evidence-counts-everywhere
name: Evidence with no scope counts everywhere
kind: product
on: [capability:point-code-at-docs]
description: >-
  Evidence for a rule counts for everything that follows it unless its
  annotation says what it's about, instead of having to say so every time.
benefit: >-
  Most rules are kept in one place for everything that follows them, so most
  teams never write a scope, and nothing they've already written changes.
drawback: >-
  Where each follower has code of its own, someone who forgets the scope makes
  a check of one look like a check of all, and nothing warns them.
---

A project could have said that its evidence always needs a scope, or counts
only for its own features. Either would be a setting whoever reads the code
can't see, so the annotation says it instead.

Look again if unscoped evidence keeps making features look checked when they
aren't.
