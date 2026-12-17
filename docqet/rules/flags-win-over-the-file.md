---
docqet: rule
id: flags-win-over-the-file
name: A flag wins over a variable, a variable over the file, and the file over the default
kind: product
description: >-
  When a setting is given in more than one place, the server uses the one
  closest to how it was started: its flag, then its environment variable, then
  the file, then the default.
uses: [concept:server-configuration]
---

The one that wins replaces the others whole. Nothing is merged, so a list given
as a variable is the whole list.

A variable named inside the file, such as `${FRONT_DESK_KEY}`, is part of the
file's value, not a setting's own variable.
