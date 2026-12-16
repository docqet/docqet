---
docqet: rule
id: only-the-cli-indexes
name: Only the CLI indexes
kind: technical
description: >-
  Only `docqet`'s commands call `index.Index`, on the files where they're
  run. The server never reads a repository: it holds only the states sent to
  it.
uses: [concept:state]
---

`docqet preview` indexes the working tree it's run in, since it's a command,
and sends the server only the state. The server can still call `index` for
what isn't reading a project, such as the fields each type has, which the
guide shows.
