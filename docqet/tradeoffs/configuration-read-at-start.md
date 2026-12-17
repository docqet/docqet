---
docqet: tradeoff
id: configuration-read-at-start
name: Configuration is read only at start
kind: technical
on: [component:server]
description: >-
  The server reads its flags, variables and configuration file once, as it
  starts, and keeps them in memory, rather than watching the file or copying it
  into the database.
benefit: >-
  The file is all there is to know, so there's nothing to reconcile or clean up
  after, and several servers given the same file can't disagree.
drawback: >-
  Any change, such as letting in an app or replacing its key, takes a restart,
  by someone who can change the server's file.
---

Copying what the file defines into the database was the alternative. It would
put it beside what's added on the server, and then each start has to work out
what the file used to define and take it out.

Look again when restarts get in the way, or teams who don't run the server need
to let in their own apps.
