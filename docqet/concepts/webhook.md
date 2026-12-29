---
docqet: concept
id: webhook
name: Webhook
description: >-
  Somewhere a team's server sends events: another tool's address, which events
  it's sent, and the secrets that prove they came from that server.
confused-with:
  - concept: concept:event
    summary: >-
      what's sent. A webhook is where it goes.
---

A webhook is part of the [server's configuration](server-configuration.md#webhooks),
and is told only of what happens from when the server starts with it. It's sent
only the types of event it names, so a new type never reaches a tool that didn't
ask for it.

It has one secret, or two while its tool moves from an old one to a new one. No
two webhooks share a secret, so one tool can't pass off an event as another's.
