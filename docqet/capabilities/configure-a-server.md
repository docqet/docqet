---
docqet: capability
id: configure-a-server
name: Configure a server
description: >-
  Engineers keep how their team's server is set up in a file, under version
  control, and the server sets itself up from it each time it starts.
stability: prototype
within: feature:sharing
used-by: [persona:engineer]
follows:
  - rule:same-configuration-same-server
  - rule:configuration-file-manages-its-own
  - rule:flags-win-over-the-file
  - rule:no-start-on-bad-configuration
  - rule:variables-only-fill-in-values
uses: [concept:server-configuration]
---
