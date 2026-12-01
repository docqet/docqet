---
docqet: tradeoff
id: trailers-not-remembered
name: Trailers aren't remembered
kind: technical
on: [mechanism:commands]
description: >-
  `docqet rename` prints the trailer to commit with, and nothing keeps it for
  the commit.
benefit: Nothing a command did earlier changes what another does.
drawback: >-
  A rename committed without its trailer reads in history as one doc removed
  and an unrelated one added. A `prepare-commit-msg` hook that adds it can
  come later, if that turns out to be common.
---
