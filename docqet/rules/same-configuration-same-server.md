---
docqet: rule
id: same-configuration-same-server
name: Starting a server again with the same configuration changes nothing
kind: product
description: >-
  A server started again with the same flags, variables and file is set up
  exactly as it was, however many times it starts, so a restart is always safe.
uses: [concept:server-configuration]
---

What an earlier start was given leaves nothing behind: an app taken out of the
file is gone at the next start, and one put back is let in as it was before.
Several servers started with the same configuration are all set up the same.
