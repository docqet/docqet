---
docqet: tradeoff
id: levels-read-when-built
name: An app's levels are read when it's built
kind: product
on: [capability:mark-stability-in-an-app]
description: >-
  An app has the levels that were declared when it was built, rather than asking
  the server for them each time someone uses it.
benefit: >-
  A level never gets ahead of the version of the app people have, and its marks
  are there even when the server isn't, so nothing unfinished passes for stable.
drawback: >-
  A new level shows only once the app is next deployed, which someone has to see
  to when the capability is declared in another repository.
---

An app doesn't mark what's GA unless its team chooses to, so a mark that fails
to show says the opposite of what it should. Asking the server each time would
fail that way whenever it couldn't be reached.

It also keeps the server out of it for an app that has its docs beside its code:
building it needs only the docs, even when they're several projects'. Only one
whose capabilities another repository declares reads them from the server, as
it's built.

Look again if apps are often left showing a level that's since changed.
