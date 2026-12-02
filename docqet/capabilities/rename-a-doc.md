---
docqet: capability
id: rename-a-doc
name: Rename a doc
description: >-
  Engineers change a doc's ID, with everything that names it, and get the
  trailer to commit it with.
stability: draft
within: feature:docs
solves: [problem:docs-drift-from-code, problem:docs-slow-every-change]
---

Nothing builds it yet. `docqet rename` once did, and was taken out with
everything else that tracks change over time. Until it's built, an ID is
changed by hand along with every reference to it, and `docqet check` reports
any reference left behind.
