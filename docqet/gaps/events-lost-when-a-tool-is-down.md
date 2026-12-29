---
docqet: gap
id: events-lost-when-a-tool-is-down
name: Events lost when a tool is down
kind: product
on: [capability:send-events-to-other-tools]
impact: inconvenient
likelihood: expected
reach: some
description: >-
  A tool that can't be reached for more than about half a minute, or while the
  server restarts, never hears of what happened then. The feedback itself is
  kept, but someone has to look for it.
---

Each event is tried three times, over about half a minute, and then given up on.
Ones still waiting aren't kept when the server stops. The server's log says which were lost, but
nothing sends them again.

Closing it takes keeping events until they're delivered, and trying for days, as
[Standard Webhooks](https://www.standardwebhooks.com) suggests.
