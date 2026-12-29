---
docqet: component
id: updates-library
name: Updates library
description: >-
  The React library an app installs to show its users what's changed,
  `packages/updates`: the ways to open the panel, the panel itself, and
  remembering what each person has read.
serves: [capability:read-updates, capability:show-updates-in-an-app]
---

Like the [feedback library](feedback-library.md), it runs in other teams' apps,
so it depends on React alone and shares no code with the [UI](ui.md). Its
classes start with `upd-`, with a variable for each color. An app can use
either library without the other: one that uses both hands the panel's "Give
feedback" to the feedback form itself.

What someone has read is kept in their browser, by update. The server never
learns who read what.

How to use it is in [its README](../../packages/updates/README.md), and `make
feedback-demo` runs a made-up app with it.
