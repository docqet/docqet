---
docqet: tradeoff
id: webhooks-reach-any-address
name: Webhooks can reach any address
kind: technical
on: [component:server]
description: >-
  The server sends events to whatever address its configuration gives, those
  inside its own network included, rather than refusing internal ones as
  Standard Webhooks recommends.
benefit: >-
  Events can go to a tool the team runs beside the server, with nothing more to
  set up.
drawback: >-
  Whoever can change the configuration file can have the server send requests to
  anything it can reach.
---

Whoever can change the file already runs the server, so this gives them nothing
new. The server never follows a redirect, so a receiver can't send it on to
somewhere else.

Look again before anyone can add a webhook on the running server: someone who
only uses Docqet could then reach what only the server should.
