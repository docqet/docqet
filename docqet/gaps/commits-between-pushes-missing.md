---
docqet: gap
id: commits-between-pushes-missing
name: Commits between pushes are missing
kind: product
on: [capability:look-back, capability:see-a-parts-changes]
impact: inconvenient
likelihood: possible
reach: some
description: >-
  The server has only the last commit of each push, so nobody can look back at
  one in between, or tell apart the commits behind a change that were pushed
  together.
---

Neither capability is started, so it bites only once one is.

It comes from [sending only the last commit](../tradeoffs/only-the-last-commit-is-sent.md).
Until it's closed, `docqet diff` compares any two commits in the repository, and
`docqet apply --from <commit>` sends the server those it's missing.

[Trends](../capabilities/view-trends.md) aren't short of anything: they'd have a
point for each push.
