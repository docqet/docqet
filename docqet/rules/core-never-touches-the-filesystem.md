---
docqet: rule
id: core-never-touches-the-filesystem
name: The core never touches the filesystem
kind: technical
description: >-
  `state`, `index`, `check`, `combine` and `derive` work only on what they're
  given, never on files, git, the network or a database themselves, so the CLI
  and the server never disagree.
---

`index` reads a project through the `fs.FS` it's given, so it can't tell a
working tree from a commit. What opens the files is the command calling it.
