---
docqet: capability
id: send-events-to-other-tools
name: Send events to other tools
description: >-
  Engineers have the server tell the team's other tools when something happens,
  such as new feedback, so people hear of it where they already work.
stability: prototype
within: feature:sharing
used-by: [persona:engineer]
uses:
  - concept:event
  - concept:webhook
  - concept:feedback
  - concept:server-configuration
---

## Includes

- They choose which events each tool is told of.
- They can tell several tools about the same event.
- A tool can check that what it's sent came from their server, and hasn't been
  changed.
- They replace the secret a tool checks with, without missing an event.

How to set it up, and what each event holds, is in
[Webhooks](../../docs/webhooks.md).
