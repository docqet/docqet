---
docqet: rule
id: variables-only-fill-in-values
name: A variable only ever fills in a value
kind: product
description: >-
  Whatever an environment variable holds, it's one value where the file names
  it. It never adds a setting or an entry, or changes any other.
uses: [concept:server-configuration]
---

A variable holding line breaks, colons or another `${NAME}` is used as it is,
as text. Where the file has `- ${FRONT_DESK_KEY}`, it's always one key, even
when the variable holds two with a comma between them.
