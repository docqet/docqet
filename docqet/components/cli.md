---
docqet: component
id: cli
name: CLI
description: >-
  The `docqet` command: every subcommand, reading the working tree
  or the server, and the server and UI started with `docqet serve`.
is: archetype:cli
serves:
  - capability:check-for-findings
  - capability:see-what-a-change-touches
  - capability:look-up-a-doc
  - capability:preview-a-change
  - capability:set-up-a-project
  - capability:guide-an-agent
  - capability:view-the-rubric
  - capability:apply-states
---

The commands are in `internal/commands`, one file each, and `cmd/docqet` only
starts them. How every command behaves is the
[commands](../mechanisms/commands.md) mechanism, and each command's flags are
drafted in [cmd/docqet](../../cmd/docqet/README.md).
