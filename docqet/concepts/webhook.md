---
docqet: concept
id: webhook
name: Webhook
description: >-
  Somewhere a team's server sends events: another tool's address, which events
  it's sent, and how they're written.
confused-with:
  - concept: concept:event
    summary: >-
      what's sent. A webhook is where it goes.
---

A webhook is part of the [server's configuration](server-configuration.md#webhooks),
and is told only of what happens from when the server starts with it. It's sent
only the types of event it names, so a new type never reaches a tool that didn't
ask for it. It can also name the products it's told about. Unless it does, it's
told about every product on the server.

Its format is how what it's sent is written:

- **Standard**, unless it says otherwise: the event as data, for a tool to use,
  written as [Standard Webhooks](https://www.standardwebhooks.com) says. It's
  signed with the webhook's secret, which proves it came from the server. There's
  one secret, or two while the tool moves from an old one to a new one. No two
  webhooks share one, so one tool can't pass off an event as another's.
- **Discord**: a message for people to read, in a Discord channel. It has no
  secret, since Discord checks none: whoever has the address can post there, so
  the address is kept as a secret instead. Files on feedback stay in Docqet,
  unless the webhook is set to show images.
