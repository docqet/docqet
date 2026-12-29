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

- They choose which events each tool is told of, and about which products.
- They can tell several tools about the same event.
- They can have new feedback posted in a Discord channel, as a message people can
  read at a glance, with a link to open it in Docqet.
- They choose whether those messages show the first image on the feedback. Unless
  they do, files stay in Docqet.
- Any other tool can check that what it's sent came from their server, and hasn't been
  changed.
- They replace the secret such a tool checks with, without missing an event.

How to set it up, and what each event holds, is in
[Webhooks](../../docs/webhooks.md).
