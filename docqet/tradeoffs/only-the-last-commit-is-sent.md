---
docqet: tradeoff
id: only-the-last-commit-is-sent
name: Only the last commit of each push is sent
kind: product
on: [capability:apply-states]
description: >-
  CI sends the server the last commit of each push to the main branch, not
  every commit in it.
benefit: >-
  Sending takes as long however many commits a push has, so it stays quick in a
  repository of many projects, where each commit would be sent once for every
  project.
drawback: >-
  The server never has the commits in between, so nobody can see there what the
  software was like at one of them unless someone sends it.
---

A repository of 100 projects would take about 15 minutes to send a push of 57
commits whole, and under half a minute to send its last. Those are estimates,
from what sending one took with seven projects.

A project whose folder a push leaves as it was isn't sent at all: its state would
be the one the server has. When another version of Docqet indexed it, that
commit is sent again, since this one may find more in the same files.

Nothing is lost for good: `docqet apply --from <commit>` sends every commit from
one on, as long as git still has them. Updates don't need them either: which
commits an update is from, and whether they're live, is read from git.

## What we weighed

- **Every commit**, which it was. It's the finest record, but only
  [History](../features/history.md) would use it, and nobody has started that.
- **Each project's own commits**, those that change something in its folder, and
  the last of each push. It loses no state and is nearly as quick, but reading
  a commit that wasn't sent would mean finding the one before it that was.

Look again when History is started: what its capabilities are missing until then
is [a gap](../gaps/commits-between-pushes-missing.md).
