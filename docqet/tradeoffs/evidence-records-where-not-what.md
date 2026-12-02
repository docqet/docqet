---
docqet: tradeoff
id: evidence-records-where-not-what
name: Evidence says where the code is, not what it says
kind: product
on: [capability:point-code-at-docs, capability:view-claims-beside-evidence]
description: >-
  Each annotated place is recorded as its file and the lines of what it's
  on, never the code there, and anything that shows the code reads it from
  the repository. The alternative was to record the line, or the block,
  as written.
benefit: >-
  No client code leaves the repository with the docs, so there's nothing of
  it to leak, license or keep, and what's shown is always the code at that
  commit, as long as anyone wants, rather than a copy cut short.
drawback: >-
  Without access to the repository, evidence is a file and its lines: the
  command line shows no code, and a reader who can't reach the repository
  sees only where it is. Lines in a working tree changed since it was
  indexed can have moved, which is only noticed when the code is shown.
---

It's how [A client's code stays in its own repository](../constraints/client-code-stays-with-the-client.md)
is kept to. Where the code can be read from is in
[`docqet.yaml`](../concepts/project.md#where-its-files-can-be-read).
