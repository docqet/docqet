---
docqet: rule
id: configuration-file-manages-its-own
name: The configuration file manages only what it defines
kind: product
description: >-
  What the file defines can't be changed on the running server, only in the
  file. What's added any other way is never changed or removed by the file.
uses: [concept:server-configuration]
---

It goes by each thing the file names, not by its section. When the file defines
the app `front-desk`, and someone adds `kiosk` on the server, `front-desk` can't
be changed there, `kiosk` can, and a restart leaves `kiosk` as it was.

Whoever tries to change what the file defines is told that the file manages it.
Taking something out of the file removes it: it doesn't become something that
can be changed on the server.

Flags and variables are configuration too, given when the server starts, so
[one that wins over the file](flags-win-over-the-file.md) doesn't break this.
